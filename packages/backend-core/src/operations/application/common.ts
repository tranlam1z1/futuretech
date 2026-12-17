import type { Permission } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';

export const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
export const conflict = (code: string, message: string) =>
  new DomainError('conflict', code, message);
export const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);
export const stale = () =>
  conflict('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');

/** Outside the actor's branches a record does not exist. */
export function requireBranch(actor: Actor, permission: Permission, branchId: string) {
  const scope = requireScope(actor, permission);
  if (scope !== 'all' && !scope.includes(branchId)) throw notFound();
}

export function inScope(actor: Actor, permission: Permission): { branchId?: { in: string[] } } {
  const scope = requireScope(actor, permission);
  return scope === 'all' ? {} : { branchId: { in: scope } };
}

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
export const asDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
