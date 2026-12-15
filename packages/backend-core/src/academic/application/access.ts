import type { Prisma } from '@futuretech/database';
import { branchScope, type Permission } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import type { Actor } from '../../identity/application/sessions.js';

export const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
export const conflict = (code: string, message: string, details: unknown[] = []) =>
  new DomainError('conflict', code, message, details);
export const invalid = (code: string, message: string, details: unknown[] = []) =>
  new DomainError('validation', code, message, details);
export const forbidden = (code: string, message: string) =>
  new DomainError('forbidden', code, message);
export const stale = () =>
  conflict('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');

/** Branches the actor runs or reads with this permission, or `null` for none. */
export const branches = (actor: Actor, permission: Permission) =>
  branchScope(actor.grants, permission);

export function canManageBranch(actor: Actor, branchId: string): boolean {
  const scope = branches(actor, 'classes:manage');
  return scope === 'all' || (scope !== null && scope.includes(branchId));
}

export function requireManage(actor: Actor, branchId: string): void {
  if (!canManageBranch(actor, branchId)) throw notFound();
}

/**
 * Classes the actor may see: their branches (staff), plus the classes they teach or assist.
 * A teacher's branch grant does not open the whole branch.
 */
export function visibleClasses(actor: Actor): Prisma.SchoolClassWhereInput {
  const scope = branches(actor, 'classes:read');
  if (scope === 'all') return {};
  const own: Prisma.SchoolClassWhereInput[] = [
    { teacherId: actor.userId },
    { assistants: { some: { userId: actor.userId } } },
  ];
  return { OR: [...(scope ? [{ branchId: { in: scope } }] : []), ...own] };
}

/** Sessions the actor may see: staff by branch; teachers only the sessions they take. */
export function visibleSessions(actor: Actor): Prisma.ClassSessionWhereInput {
  const scope = branches(actor, 'classes:read');
  if (scope === 'all') return {};
  const own: Prisma.ClassSessionWhereInput[] = [
    { teacherId: actor.userId },
    { class: { assistants: { some: { userId: actor.userId } } } },
  ];
  return { OR: [...(scope ? [{ class: { branchId: { in: scope } } }] : []), ...own] };
}
