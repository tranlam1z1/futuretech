import { randomBytes } from 'node:crypto';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { permissionsOf } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import { normalizeIdentifier } from '../../identity/domain/identifier.js';
import { hashPassword } from '../../identity/domain/password.js';
import { findStudent, getStudent, notFound, stale, studentScope } from './students.js';

export type Relationship = 'FATHER' | 'MOTHER' | 'OTHER';

interface Contact {
  name: string;
  phone: string;
  email?: string;
}

function canonical({ phone, email }: Contact) {
  const parsedPhone = normalizeIdentifier(phone);
  if (!parsedPhone || !('phone' in parsedPhone)) {
    throw new DomainError('validation', 'INVALID_CONTACT', 'Số điện thoại không hợp lệ');
  }
  const parsedEmail = email ? normalizeIdentifier(email) : null;
  if (email && (!parsedEmail || !('email' in parsedEmail))) {
    throw new DomainError('validation', 'INVALID_CONTACT', 'Email không hợp lệ');
  }
  return {
    phone: parsedPhone.phone,
    email: parsedEmail && 'email' in parsedEmail ? parsedEmail.email : null,
  };
}

export async function addGuardian(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  input: Contact & { relationship: Relationship },
  meta: RequestMeta,
) {
  const contact = canonical(input);
  await ctx.prisma.$transaction(async (tx) => {
    const student = await findStudent(tx, actor, studentId, 'students:manage');
    // An existing record keeps its own name and email: one family, one profile.
    const guardian = await tx.guardian.upsert({
      where: { phone: contact.phone },
      create: { name: input.name, ...contact },
      update: {},
    });
    const linked = await tx.guardianLink.findUnique({
      where: { guardianId_studentId: { guardianId: guardian.id, studentId } },
    });
    if (linked && !linked.revokedAt) {
      throw new DomainError('conflict', 'ALREADY_LINKED', 'Phụ huynh này đã được liên kết');
    }
    // Re-adding a revoked link starts again, unverified.
    await tx.guardianLink.upsert({
      where: { guardianId_studentId: { guardianId: guardian.id, studentId } },
      create: { guardianId: guardian.id, studentId, relationship: input.relationship },
      update: {
        relationship: input.relationship,
        revokedAt: null,
        verifiedAt: null,
        verifiedBy: null,
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'guardian.linked',
      objectType: 'guardian',
      objectId: guardian.id,
      branchId: student.branchId,
      data: { studentId },
    });
  });
  return getStudent(ctx, actor, studentId);
}

/** A live link whose student the actor manages. */
async function findLink(db: Db, actor: Actor, id: string) {
  const link = await db.guardianLink.findFirst({
    where: { id, revokedAt: null, student: studentScope(actor, 'students:manage') },
    include: { student: true },
  });
  if (!link) throw notFound();
  return link;
}

export async function changeLink(
  ctx: IdentityContext,
  actor: Actor,
  linkId: string,
  change: 'verify' | 'revoke',
  meta: RequestMeta,
) {
  const link = await ctx.prisma.$transaction(async (tx) => {
    const found = await findLink(tx, actor, linkId);
    await tx.guardianLink.update({
      where: { id: linkId },
      data:
        change === 'verify'
          ? { verifiedAt: new Date(), verifiedBy: actor.userId }
          : { revokedAt: new Date() },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: change === 'verify' ? 'guardian.verified' : 'guardian.revoked',
      objectType: 'guardian',
      objectId: found.guardianId,
      branchId: found.student.branchId,
      data: { studentId: found.studentId },
    });
    return found;
  });
  return getStudent(ctx, actor, link.studentId);
}

/** A guardian is reachable through any of their children in the actor's branches. */
async function findGuardian(db: Db, actor: Actor, id: string) {
  const guardian = await db.guardian.findFirst({
    where: {
      id,
      links: { some: { revokedAt: null, student: studentScope(actor, 'students:manage') } },
    },
    include: { links: { where: { revokedAt: null } } },
  });
  if (!guardian) throw notFound();
  return guardian;
}

export async function updateGuardian(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: Contact & { version: number },
  meta: RequestMeta,
): Promise<void> {
  const contact = canonical(input);
  try {
    await ctx.prisma.$transaction(async (tx) => {
      await findGuardian(tx, actor, id);
      const { count } = await tx.guardian.updateMany({
        where: { id, version: input.version },
        data: { name: input.name, ...contact, version: { increment: 1 } },
      });
      if (count === 0) throw stale();
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'guardian.updated',
        objectType: 'guardian',
        objectId: id,
      });
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw new DomainError('conflict', 'DUPLICATE_GUARDIAN', 'Số điện thoại đã thuộc hồ sơ khác');
  }
}

/** Gives a verified guardian a way to sign in, with the parent role and nothing else. */
export async function issueParentAccount(
  ctx: IdentityContext,
  actor: Actor,
  guardianId: string,
  meta: RequestMeta,
): Promise<{ temporaryPassword: string | null }> {
  const password = randomBytes(12).toString('base64url');
  const passwordHash = await hashPassword(password);
  return ctx.prisma.$transaction(async (tx) => {
    const guardian = await findGuardian(tx, actor, guardianId);
    if (guardian.userId) {
      throw new DomainError('conflict', 'ACCOUNT_EXISTS', 'Phụ huynh này đã có tài khoản');
    }
    if (!guardian.links.some((link) => link.verifiedAt)) {
      throw new DomainError('conflict', 'NOT_VERIFIED', 'Cần xác minh liên kết trước');
    }
    const existing = await tx.user.findFirst({
      where: {
        OR: [{ phone: guardian.phone }, ...(guardian.email ? [{ email: guardian.email }] : [])],
      },
      include: { grants: true },
    });
    let userId = existing?.id;
    if (existing) {
      // Only an account administrator may widen what an existing account can see.
      if (!permissionsOf(actor.grants).includes('users:manage')) {
        throw new DomainError(
          'conflict',
          'ACCOUNT_EXISTS',
          'Số điện thoại hoặc email đã có tài khoản. Nhờ quản trị viên liên kết.',
        );
      }
      if (!existing.grants.some((g) => g.role === 'PARENT')) {
        await tx.roleGrant.create({ data: { userId: existing.id, role: 'PARENT' } });
      }
    } else {
      const created = await tx.user.create({
        data: {
          name: guardian.name,
          phone: guardian.phone,
          email: guardian.email,
          kind: 'PARENT',
          passwordHash,
          grants: { create: { role: 'PARENT' } },
        },
      });
      userId = created.id;
    }
    await tx.guardian.update({ where: { id: guardianId }, data: { userId } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'guardian.account_issued',
      objectType: 'guardian',
      objectId: guardianId,
      data: { existingAccount: Boolean(existing) },
    });
    return { temporaryPassword: existing ? null : password };
  });
}
