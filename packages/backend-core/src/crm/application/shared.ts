import type { Prisma } from '@futuretech/database';
import type { Db } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { branchScope, type Permission } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import { normalizeIdentifier } from '../../identity/domain/identifier.js';
import { pickNext } from '../domain/pick.js';

export const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
export const stale = () =>
  new DomainError('conflict', 'STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');
export const conflict = (code: string, message: string, details: unknown[] = []) =>
  new DomainError('conflict', code, message, details);
export const invalid = (code: string, message: string, details: unknown[] = []) =>
  new DomainError('validation', code, message, details);

export const leadCode = (number: number) => `LD-${String(number).padStart(6, '0')}`;
export const day = (date: Date) => date.toISOString().slice(0, 10);

/** Leads the actor may reach. Merged records are history, not work. */
export function leadScope(actor: Actor, permission: Permission): Prisma.LeadWhereInput {
  const scope = requireScope(actor, permission);
  return { mergedIntoId: null, ...(scope === 'all' ? {} : { branchId: { in: scope } }) };
}

export async function findLead(db: Db, actor: Actor, id: string, permission: Permission) {
  const row = await db.lead.findFirst({ where: { AND: [{ id }, leadScope(actor, permission)] } });
  if (!row) throw notFound();
  return row;
}

export const mayIn = (actor: Actor, permission: Permission, branchId: string) => {
  const scope = branchScope(actor.grants, permission);
  return scope === 'all' || (scope !== null && scope.includes(branchId));
};

/** A branch the actor works for, and that is still open. */
export async function requireBranch(
  db: Db,
  actor: Actor,
  permission: Permission,
  branchId: string,
) {
  requireScope(actor, permission);
  if (!mayIn(actor, permission, branchId)) {
    throw new DomainError('forbidden', 'FORBIDDEN', 'Bạn không phụ trách cơ sở này');
  }
  const branch = await db.branch.findFirst({ where: { id: branchId, active: true } });
  if (!branch) throw invalid('INVALID_BRANCH', 'Cơ sở không tồn tại hoặc đã đóng');
}

/** Canonical phone and email, and at least one of them. */
export function contactOf(input: { phone?: string; email?: string }) {
  const phone = input.phone ? normalizeIdentifier(input.phone) : null;
  if (input.phone && (!phone || !('phone' in phone))) {
    throw invalid('INVALID_CONTACT', 'Số điện thoại không hợp lệ');
  }
  const email = input.email ? normalizeIdentifier(input.email) : null;
  if (input.email && (!email || !('email' in email))) {
    throw invalid('INVALID_CONTACT', 'Email không hợp lệ');
  }
  const result = {
    phone: phone && 'phone' in phone ? phone.phone : null,
    email: email && 'email' in email ? email.email : null,
  };
  if (!result.phone && !result.email) {
    throw invalid('CONTACT_REQUIRED', 'Cần số điện thoại hoặc email');
  }
  return result;
}

/**
 * Serialises everything that decides on a phone or email of a branch. Keys are taken in one
 * sorted pass, so two callers with overlapping contacts can never wait on each other.
 */
export async function lockContacts(
  db: Db,
  branchId: string,
  contacts: { phone: string | null; email: string | null }[],
) {
  const keys = [
    ...new Set(contacts.flatMap((c) => [c.phone, c.email]).filter((k): k is string => !!k)),
  ].sort();
  for (const key of keys) {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lead-contact:${branchId}:${key}`}))`;
  }
}

export const lockContact = (
  db: Db,
  branchId: string,
  contact: { phone: string | null; email: string | null },
) => lockContacts(db, branchId, [contact]);

/** Open leads of the branch that share the phone or the email. */
export async function findDuplicates(
  db: Db,
  branchId: string,
  contact: { phone: string | null; email: string | null },
  exceptId?: string,
) {
  const or: Prisma.LeadWhereInput[] = [
    ...(contact.phone ? [{ phone: contact.phone }] : []),
    ...(contact.email ? [{ email: contact.email }] : []),
  ];
  if (or.length === 0) return [];
  return db.lead.findMany({
    where: { branchId, mergedIntoId: null, OR: or, ...(exceptId ? { id: { not: exceptId } } : {}) },
    orderBy: { createdAt: 'asc' },
  });
}

export function addEvent(
  db: Db,
  leadId: string,
  kind: Prisma.LeadEventCreateManyInput['kind'],
  actorId: string | null,
  body?: string | null,
  data?: Prisma.InputJsonValue,
) {
  return db.leadEvent.create({ data: { leadId, kind, actorId, body: body ?? null, data } });
}

/** People who may own leads of a branch: admissions officers and the branch manager. */
export async function assignableIds(db: Db, branchId: string): Promise<string[]> {
  const rows = await db.roleGrant.findMany({
    where: { branchId, role: { in: ['ADMISSIONS', 'BRANCH_MANAGER'] }, user: { disabledAt: null } },
    select: { userId: true },
  });
  return [...new Set(rows.map((r) => r.userId))];
}

/**
 * Round-robin among the branch's admissions officers; null when there is nobody. A routing rule
 * matching the source or programme narrows the choice to its officers who are still active.
 */
export async function nextAssignee(
  db: Db,
  branchId: string,
  lead: { source: string; program?: string | null },
): Promise<string | null> {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lead-assign:${branchId}`}))`;
  const officers = await db.roleGrant.findMany({
    where: { branchId, role: 'ADMISSIONS', user: { disabledAt: null } },
    select: { userId: true },
  });
  const all = [...new Set(officers.map((o) => o.userId))];
  const rules = await db.leadRoutingRule.findMany({ where: { branchId } });
  const program = lead.program?.toLocaleLowerCase('vi');
  const matched = new Set(
    rules
      .filter(
        (r) =>
          (!r.source || r.source === lead.source) &&
          (!r.program || !!program?.includes(r.program.toLocaleLowerCase('vi'))),
      )
      .map((r) => r.assigneeId),
  );
  // A rule may name the branch manager, who is not in the ordinary rotation.
  const narrowed =
    matched.size > 0 ? (await assignableIds(db, branchId)).filter((id) => matched.has(id)) : [];
  const ids = narrowed.length > 0 ? narrowed : all;
  if (ids.length === 0) return null;
  const last = await db.lead.groupBy({
    by: ['assigneeId'],
    where: { assigneeId: { in: ids } },
    _max: { assignedAt: true },
  });
  return pickNext(
    ids.map((id) => ({
      id,
      lastAssignedAt: last.find((l) => l.assigneeId === id)?._max.assignedAt ?? null,
    })),
  );
}

export async function namesOf(db: Db, ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((i): i is string => !!i))];
  if (unique.length === 0) return new Map();
  const users = await db.user.findMany({
    where: { id: { in: unique } },
    select: { id: true, name: true },
  });
  return new Map(users.map((u) => [u.id, u.name]));
}

export type LeadRow = Prisma.LeadGetPayload<object>;

export function summary(row: LeadRow, names: Map<string, string>) {
  return {
    id: row.id,
    code: leadCode(row.number),
    branchId: row.branchId,
    parentName: row.parentName,
    phone: row.phone,
    email: row.email,
    childName: row.childName,
    program: row.program,
    source: row.source,
    stage: row.stage,
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeId ? (names.get(row.assigneeId) ?? null) : null,
    tags: row.tags,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Bumps the version only when nobody changed the row since the caller read it. */
export async function guarded(
  db: Db,
  id: string,
  version: number,
  data: Prisma.LeadUncheckedUpdateManyInput,
) {
  const { count } = await db.lead.updateMany({
    where: { id, version },
    data: { ...data, version: { increment: 1 } },
  });
  if (count === 0) throw stale();
}
