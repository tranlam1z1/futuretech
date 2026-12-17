import { randomBytes } from 'node:crypto';
import { requireManage } from '../../academic/application/access.js';
import { notifyStudents } from '../../notifications/application/notify.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { DomainError } from '../../identity/domain/errors.js';
import {
  type CertificateRule,
  certificateProblems,
  DEFAULT_CERTIFICATE_RULE,
  finalScore,
  percent,
} from '../domain/marking.js';
import { conflict, day, invalid, notFound } from './access.js';
import { bestPublished } from './grading.js';

/** Attendance of completed sessions, and the average of closed assignments (a missing one is 0). */
async function statsOf(db: Db, enrollment: { id: string; studentId: string; classId: string }) {
  const [sessions, present, assignments, subs] = await Promise.all([
    db.classSession.count({ where: { classId: enrollment.classId, status: 'COMPLETED' } }),
    db.attendance.count({
      where: {
        studentId: enrollment.studentId,
        status: { in: ['PRESENT', 'LATE'] },
        session: { classId: enrollment.classId, status: 'COMPLETED' },
      },
    }),
    db.assignment.findMany({
      where: { classId: enrollment.classId, status: 'CLOSED', maxScore: { gt: 0 } },
      select: { id: true, maxScore: true },
    }),
    db.submission.findMany({
      where: { enrollmentId: enrollment.id, status: 'GRADED', assignment: { status: 'CLOSED' } },
      select: { assignmentId: true, score: true, publishedAt: true },
    }),
  ]);
  const earned = assignments.reduce(
    (sum, a) => sum + (bestPublished(subs.filter((s) => s.assignmentId === a.id))?.score ?? 0),
    0,
  );
  const possible = assignments.reduce((sum, a) => sum + a.maxScore, 0);
  return {
    attendanceRate: percent(present, sessions),
    averageScore: percent(earned, possible),
    graded: assignments.length,
  };
}

const certView = (c: {
  id: string;
  code: string;
  issuedAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;
}) => ({
  id: c.id,
  code: c.code,
  issuedAt: day(c.issuedAt) ?? '',
  revoked: c.revokedAt !== null,
  revokeReason: c.revokeReason,
});

/** Each student of the class: the numbers, what stands in the way, and the certificate if any. */
export async function classCertificates(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  rule: CertificateRule = DEFAULT_CERTIFICATE_RULE,
) {
  const klass = await ctx.prisma.schoolClass.findUnique({ where: { id: classId } });
  if (!klass) throw notFound();
  requireManage(actor, klass.branchId);
  const enrollments = await ctx.prisma.enrollment.findMany({
    where: { classId, status: { in: ['ACTIVE', 'COMPLETED'] } },
    include: { student: { select: { name: true } }, certificate: true },
    orderBy: { student: { name: 'asc' } },
  });
  const items = [];
  for (const e of enrollments) {
    const stats = await statsOf(ctx.prisma, e);
    items.push({
      enrollmentId: e.id,
      studentName: e.student.name,
      ...stats,
      finalScore: finalScore(stats),
      problems: certificateProblems(stats, rule),
      certificate: e.certificate ? certView(e.certificate) : null,
    });
  }
  return { rule, items };
}

const newCode = () => `FT-${randomBytes(6).toString('hex').toUpperCase()}`;

export async function issueCertificate(
  ctx: IdentityContext,
  actor: Actor,
  enrollmentId: string,
  rule: CertificateRule,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM enrollments WHERE id = ${enrollmentId}::uuid FOR UPDATE`;
    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { class: { select: { branchId: true } }, certificate: true },
    });
    if (!enrollment) throw notFound();
    requireManage(actor, enrollment.class.branchId);
    if (enrollment.status !== 'ACTIVE' && enrollment.status !== 'COMPLETED') {
      throw conflict('NOT_ACTIVE', 'Ghi danh này không đủ điều kiện cấp chứng chỉ');
    }
    if (enrollment.certificate)
      throw conflict('ALREADY_ISSUED', 'Học viên đã có chứng chỉ của lớp này');
    const stats = await statsOf(tx, enrollment);
    const problems = certificateProblems(stats, rule);
    if (problems.length > 0) {
      throw invalid('NOT_ELIGIBLE', 'Học viên chưa đủ điều kiện cấp chứng chỉ', problems);
    }
    const row = await tx.certificate.create({
      data: {
        enrollmentId,
        code: newCode(),
        attendanceRate: stats.attendanceRate,
        averageScore: stats.averageScore,
        issuedBy: actor.userId,
      },
    });
    await notifyStudents(tx, [enrollment.studentId], {
      kind: 'CERTIFICATE_ISSUED',
      title: 'Đã cấp chứng chỉ',
      body: 'Chứng chỉ hoàn thành khóa học đã được cấp.',
      dedupeKey: () => `certificate:${row.id}`,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'certificate.issued',
      objectType: 'certificate',
      objectId: row.id,
      branchId: enrollment.class.branchId,
      data: { minAttendance: rule.minAttendance, minAverage: rule.minAverage },
    });
    return certView(row);
  });
}

/** Finishing a course issues the certificate by itself when the default rule is met. */
export async function issueIfEligible(
  ctx: IdentityContext,
  actor: Actor,
  enrollmentId: string,
  meta: RequestMeta,
): Promise<void> {
  try {
    await issueCertificate(ctx, actor, enrollmentId, DEFAULT_CERTIFICATE_RULE, meta);
  } catch (error) {
    // Not eligible or already issued: staff see why on the certificate list.
    if (!(error instanceof DomainError)) throw error;
  }
}

export async function revokeCertificate(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  reason: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const found = await tx.certificate.findUnique({
      where: { id },
      include: { enrollment: { include: { class: { select: { branchId: true } } } } },
    });
    if (!found) throw notFound();
    requireManage(actor, found.enrollment.class.branchId);
    const { count } = await tx.certificate.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
    if (count !== 1) throw conflict('ALREADY_REVOKED', 'Chứng chỉ đã bị thu hồi');
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'certificate.revoked',
      objectType: 'certificate',
      objectId: id,
      branchId: found.enrollment.class.branchId,
    });
    return certView(await tx.certificate.findUniqueOrThrow({ where: { id } }));
  });
}

/** Certificates of one student; a revoked one is no longer shown to the family. */
export async function certificatesOf(db: Db, studentId: string) {
  const rows = await db.certificate.findMany({
    where: { revokedAt: null, enrollment: { studentId } },
    include: {
      enrollment: {
        include: { class: { select: { name: true, course: { select: { name: true } } } } },
      },
    },
    orderBy: { issuedAt: 'desc' },
  });
  return {
    items: rows.map((c) => ({
      ...certView(c),
      className: c.enrollment.class.name,
      courseName: c.enrollment.class.course.name,
      attendanceRate: c.attendanceRate,
      averageScore: c.averageScore,
    })),
  };
}

export async function ownCertificates(ctx: IdentityContext, actor: Actor) {
  const student = await ctx.prisma.student.findFirst({
    where: { userId: actor.userId, active: true },
  });
  if (!student) throw notFound();
  return certificatesOf(ctx.prisma, student.id);
}
