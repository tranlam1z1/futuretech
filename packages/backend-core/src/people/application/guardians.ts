import { randomBytes } from 'node:crypto';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import { type Actor, revokeSessions } from '../../identity/application/sessions.js';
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
  input: Contact & { relationship: Relationship; useExisting?: boolean },
  meta: RequestMeta,
) {
  const contact = canonical(input);
  await ctx.prisma.$transaction(async (tx) => {
    const student = await findStudent(tx, actor, studentId, 'students:manage');
    // One family, one record. A different name may be a typo or a recycled number: ask.
    const known = await tx.guardian.findUnique({ where: { phone: contact.phone } });
    const sameName = known?.name.trim().toLowerCase() === input.name.trim().toLowerCase();
    if (known && !sameName && !input.useExisting) {
      throw new DomainError(
        'conflict',
        'GUARDIAN_EXISTS',
        'Số điện thoại này đã có hồ sơ phụ huynh. Chỉ dùng lại nếu đúng là cùng một người.',
      );
    }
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
  const mine = { revokedAt: null, student: studentScope(actor, 'students:manage') };
  const guardian = await db.guardian.findFirst({
    where: { id, links: { some: mine } },
    include: { links: { where: { revokedAt: null } } },
  });
  if (!guardian) throw notFound();
  const own = await db.guardianLink.findMany({ where: { guardianId: id, ...mine } });
  return {
    ...guardian,
    /** The actor has checked this person against one of their own students. */
    verifiedHere: own.some((link) => link.verifiedAt !== null),
    /** The record also serves a child the actor does not manage. */
    sharedElsewhere: guardian.links.length > own.length,
  };
}

const otherBranch = () =>
  new DomainError(
    'conflict',
    'OTHER_BRANCH',
    'Phụ huynh này còn có con ở cơ sở khác. Nhờ quản trị viên thực hiện.',
  );

/** A changed number or email is a different way to reach the account: cut the old one. */
async function detachAccount(db: Db, userId: string): Promise<void> {
  await revokeSessions(db, userId);
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.kind === 'PARENT') {
    await db.user.update({ where: { id: userId }, data: { disabledAt: new Date() } });
  } else {
    await db.roleGrant.deleteMany({ where: { userId, role: 'PARENT' } });
  }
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
      const before = await findGuardian(tx, actor, id);
      if (before.sharedElsewhere) throw otherBranch();
      const contactChanged = contact.phone !== before.phone || contact.email !== before.email;
      const { count } = await tx.guardian.updateMany({
        where: { id, version: input.version },
        data: {
          name: input.name,
          ...contact,
          version: { increment: 1 },
          ...(contactChanged ? { userId: null } : {}),
        },
      });
      if (count === 0) throw stale();
      if (contactChanged) {
        await tx.guardianLink.updateMany({
          where: { guardianId: id },
          data: { verifiedAt: null, verifiedBy: null },
        });
        if (before.userId) await detachAccount(tx, before.userId);
      }
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'guardian.updated',
        objectType: 'guardian',
        objectId: id,
        data: { contactChanged },
      });
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw new DomainError('conflict', 'DUPLICATE_GUARDIAN', 'Số điện thoại đã thuộc hồ sơ khác');
  }
}

const accountExists = (message = 'Số điện thoại đã có tài khoản. Nhờ quản trị viên liên kết.') =>
  new DomainError('conflict', 'ACCOUNT_EXISTS', message);

/** Gives a verified guardian a way to sign in, with the parent role and nothing else. */
export async function issueParentAccount(
  ctx: IdentityContext,
  actor: Actor,
  guardianId: string,
  input: { attachExisting?: boolean },
  meta: RequestMeta,
): Promise<{ temporaryPassword: string | null }> {
  const password = randomBytes(12).toString('base64url');
  const passwordHash = await hashPassword(password);
  const issue = ctx.prisma.$transaction(async (tx) => {
    const guardian = await findGuardian(tx, actor, guardianId);
    if (guardian.userId) throw accountExists('Phụ huynh này đã có tài khoản');
    if (!guardian.verifiedHere) {
      throw new DomainError('conflict', 'NOT_VERIFIED', 'Cần xác minh liên kết trước');
    }
    // The password goes to whoever asks for it, and opens every verified child.
    if (guardian.sharedElsewhere) throw otherBranch();

    // Matched by phone only: that is what staff checked, and what signs in.
    const existing = await tx.user.findUnique({
      where: { phone: guardian.phone },
      include: { grants: true, guardian: true },
    });
    let userId: string;
    if (existing) {
      // Only an account administrator may widen what an existing account can see.
      if (!permissionsOf(actor.grants).includes('users:manage')) throw accountExists();
      if (existing.guardian) throw accountExists('Tài khoản này đã gắn với hồ sơ phụ huynh khác');
      if (!input.attachExisting) {
        throw new DomainError(
          'conflict',
          'ATTACH_CONFIRM',
          'Số điện thoại này đã có tài khoản. Xác nhận thêm quyền phụ huynh cho tài khoản đó.',
          [{ accountName: existing.name }],
        );
      }
      if (!existing.grants.some((g) => g.role === 'PARENT')) {
        await tx.roleGrant.create({ data: { userId: existing.id, role: 'PARENT' } });
      }
      await revokeSessions(tx, existing.id);
      userId = existing.id;
    } else {
      if (guardian.email && (await tx.user.count({ where: { email: guardian.email } }))) {
        throw new DomainError('conflict', 'EMAIL_TAKEN', 'Email đã thuộc một tài khoản khác');
      }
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
      data: { userId, existingAccount: Boolean(existing) },
    });
    return { temporaryPassword: existing ? null : password };
  });
  return issue.catch((error: unknown) => {
    // Two requests at once: the unique constraints let one through.
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw accountExists('Phụ huynh này đã có tài khoản');
  });
}
