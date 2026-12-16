import type { Prisma } from '@futuretech/database';
import { canManageBranch, notFound } from '../../academic/application/access.js';
import type { Db } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';

export { conflict, invalid, notFound, stale } from '../../academic/application/access.js';

/** The class's academic office, or its main teacher while still granted as a teacher there. */
export const mayWork = (actor: Actor, klass: { branchId: string; teacherId: string }): boolean =>
  canManageBranch(actor, klass.branchId) ||
  (klass.teacherId === actor.userId &&
    actor.grants.some((g) => g.role === 'TEACHER' && g.branchId === klass.branchId));

export async function findWorkClass(db: Db, actor: Actor, classId: string) {
  const klass = await db.schoolClass.findUnique({ where: { id: classId } });
  if (!klass || !mayWork(actor, klass)) throw notFound();
  return klass;
}

const withClass = {
  class: { select: { branchId: true, teacherId: true, courseId: true } },
} as const;

/** Anything an unauthorised person asks for is "not found", so ids reveal nothing. */
export async function findWorkAssignment(db: Db, actor: Actor, id: string) {
  const assignment = await db.assignment.findUnique({ where: { id }, include: withClass });
  if (!assignment || !mayWork(actor, assignment.class)) throw notFound();
  return assignment;
}

/** Locks one enrollment so concurrent attempts of the same student are counted one by one. */
export async function lockEnrollment(db: Db, id: string): Promise<void> {
  await db.$queryRaw`SELECT id FROM enrollments WHERE id = ${id}::uuid FOR UPDATE`;
}

export const day = (date: Date | null): string | null => (date ? date.toISOString() : null);

export type Json = Prisma.InputJsonValue;
