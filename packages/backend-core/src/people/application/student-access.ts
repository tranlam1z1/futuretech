import { findWorkClass, notFound } from '../../assessment/application/access.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import {
  type Actor,
  createSession,
  type IssuedSession,
  sha256,
} from '../../identity/application/sessions.js';
import { DomainError } from '../../identity/domain/errors.js';
import { generateSignInCode, normalizeSignInCode } from '../domain/sign-in-code.js';
import { cutStudentAccess, findStudent, lockStudent } from './students.js';

export const CODE_LIFETIME_MS = 10 * 60_000;
export const STUDENT_SESSION_MS = 2 * 60 * 60_000;

export async function issueSignInCode(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  meta: RequestMeta,
): Promise<{ code: string; expiresAt: Date }> {
  return ctx.prisma.$transaction(async (tx) => {
    await lockStudent(tx, studentId);
    const student = await findStudent(tx, actor, studentId, 'students:manage');
    return giveCode(tx, actor, student, meta);
  });
}

/** For a teacher: only a student who is studying in a class they lead. */
export async function issueClassSignInCode(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  studentId: string,
  meta: RequestMeta,
): Promise<{ code: string; expiresAt: Date }> {
  return ctx.prisma.$transaction(async (tx) => {
    await findWorkClass(tx, actor, classId);
    await lockStudent(tx, studentId);
    const enrollment = await tx.enrollment.findFirst({
      where: { classId, studentId, status: 'ACTIVE' },
      include: { student: true },
    });
    if (!enrollment) throw notFound();
    return giveCode(tx, actor, enrollment.student, meta);
  });
}

/** The caller has checked the right to do this and holds the student lock. */
async function giveCode(
  tx: Db,
  actor: Actor,
  student: { id: string; name: string; active: boolean; userId: string | null; branchId: string },
  meta: RequestMeta,
): Promise<{ code: string; expiresAt: Date }> {
  const code = generateSignInCode();
  const expiresAt = new Date(Date.now() + CODE_LIFETIME_MS);
  if (!student.active) {
    throw new DomainError('conflict', 'STUDENT_ARCHIVED', 'Hồ sơ học viên đã ngừng');
  }
  if (!student.userId) {
    // No identifier and an unusable password: the code is the only way in.
    const user = await tx.user.create({
      data: {
        name: student.name,
        kind: 'STUDENT',
        passwordHash: '!',
        mustChangePassword: false,
        grants: { create: { role: 'STUDENT' } },
      },
    });
    await tx.student.update({ where: { id: student.id }, data: { userId: user.id } });
  }
  // Only the newest code works.
  await tx.studentCode.updateMany({
    where: { studentId: student.id, revokedAt: null, usedAt: null },
    data: { revokedAt: new Date() },
  });
  await tx.studentCode.create({
    data: { studentId: student.id, codeHash: sha256(normalizeSignInCode(code)), expiresAt },
  });
  await recordAudit(tx, meta, {
    actorId: actor.userId,
    action: 'student.code_issued',
    objectType: 'student',
    objectId: student.id,
    branchId: student.branchId,
  });
  return { code, expiresAt };
}

export async function revokeStudentAccess(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  meta: RequestMeta,
): Promise<void> {
  await ctx.prisma.$transaction(async (tx) => {
    await lockStudent(tx, studentId);
    const student = await findStudent(tx, actor, studentId, 'students:manage');
    await cutStudentAccess(tx, studentId);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'student.access_revoked',
      objectType: 'student',
      objectId: studentId,
      branchId: student.branchId,
    });
  });
}

export async function signInWithCode(
  ctx: IdentityContext,
  typed: string,
  meta: RequestMeta,
): Promise<IssuedSession> {
  const codeHash = sha256(normalizeSignInCode(typed));
  return ctx.prisma.$transaction(async (tx) => {
    // Claim first: two devices scanning one code cannot both succeed.
    const { count } = await tx.studentCode.updateMany({
      where: {
        codeHash,
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        student: { active: true },
      },
      data: { usedAt: new Date() },
    });
    if (count !== 1) {
      throw new DomainError('unauthenticated', 'INVALID_CODE', 'Mã không đúng hoặc đã hết hạn');
    }
    const { student } = await tx.studentCode.findUniqueOrThrow({
      where: { codeHash },
      include: { student: true },
    });
    const userId = student.userId!; // set when the code was issued
    const session = await createSession(tx, userId, {
      expiresAt: new Date(Date.now() + STUDENT_SESSION_MS),
    });
    await recordAudit(tx, meta, {
      actorId: userId,
      action: 'auth.student_sign_in',
      objectType: 'student',
      objectId: student.id,
      branchId: student.branchId,
    });
    return session;
  });
}
