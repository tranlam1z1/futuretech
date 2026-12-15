import type { Prisma } from '@futuretech/database';
import { branchScope, type Permission } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import type { Db } from '../../identity/application/context.js';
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

/** Branches where the account is currently a teacher or assistant. */
function teachingBranches(actor: Actor): string[] {
  return [
    ...new Set(
      actor.grants.flatMap((g) =>
        (g.role === 'TEACHER' || g.role === 'TEACHING_ASSISTANT') && g.branchId ? [g.branchId] : [],
      ),
    ),
  ];
}

/**
 * Classes the actor may see: their branches (staff), plus the classes they teach or assist
 * while still granted as a teacher there. A branch grant alone does not open the whole branch,
 * and an old assignment does not outlive the grant.
 */
export function visibleClasses(actor: Actor): Prisma.SchoolClassWhereInput {
  const scope = branches(actor, 'classes:read');
  if (scope === 'all') return {};
  const own = teachingBranches(actor);
  return {
    OR: [
      ...(scope ? [{ branchId: { in: scope } }] : []),
      ...(own.length > 0
        ? [
            {
              branchId: { in: own },
              OR: [{ teacherId: actor.userId }, { assistants: { some: { userId: actor.userId } } }],
            },
          ]
        : []),
    ],
  };
}

/** The sessions the account teaches or assists now, whatever else it may read. */
export function ownSessions(actor: Actor): Prisma.ClassSessionWhereInput {
  const own = teachingBranches(actor);
  if (own.length === 0) return { id: { in: [] } };
  return {
    class: { branchId: { in: own } },
    OR: [
      { teacherId: actor.userId },
      { class: { assistants: { some: { userId: actor.userId } } } },
    ],
  };
}

export function ownClasses(actor: Actor): Prisma.SchoolClassWhereInput {
  const own = teachingBranches(actor);
  if (own.length === 0) return { id: { in: [] } };
  return {
    branchId: { in: own },
    OR: [{ teacherId: actor.userId }, { assistants: { some: { userId: actor.userId } } }],
  };
}

/** Sessions the actor may see: staff by branch; teachers only the sessions they take. */
export function visibleSessions(actor: Actor): Prisma.ClassSessionWhereInput {
  const scope = branches(actor, 'classes:read');
  if (scope === 'all') return {};
  const own = teachingBranches(actor);
  return {
    OR: [
      ...(scope ? [{ class: { branchId: { in: scope } } }] : []),
      ...(own.length > 0
        ? [
            {
              class: { branchId: { in: own } },
              OR: [
                { teacherId: actor.userId },
                { class: { assistants: { some: { userId: actor.userId } } } },
              ],
            },
          ]
        : []),
    ],
  };
}

/** The academic office of a branch: the only people who may correct attendance late. */
export const isOffice = (actor: Actor, branchId: string): boolean =>
  actor.grants.some(
    (g) => g.role === 'ADMIN' || (g.role === 'ACADEMIC' && g.branchId === branchId),
  );

/**
 * Who may record attendance or run a session: the office, or a teacher or assistant of that
 * branch who is assigned to it. Holding the permission through another branch is not enough.
 */
export const mayRecordAttendance = (actor: Actor, branchId: string, assigned: boolean): boolean =>
  isOffice(actor, branchId) ||
  (assigned &&
    actor.grants.some(
      (g) => (g.role === 'TEACHER' || g.role === 'TEACHING_ASSISTANT') && g.branchId === branchId,
    ));

export async function isAssigned(
  db: Db,
  actor: Actor,
  session: { classId: string; teacherId: string },
): Promise<boolean> {
  return (
    session.teacherId === actor.userId ||
    (await db.classAssistant.count({ where: { classId: session.classId, userId: actor.userId } })) >
      0
  );
}

/** Serialises seat, capacity and transfer changes of classes. Lock in id order to avoid deadlock. */
export async function lockClasses(db: Db, ...ids: string[]): Promise<void> {
  for (const id of [...new Set(ids)].sort()) {
    await db.$queryRaw`SELECT id FROM classes WHERE id = ${id}::uuid FOR UPDATE`;
  }
}
