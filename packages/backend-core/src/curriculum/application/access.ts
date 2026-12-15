import type { Prisma } from '@futuretech/database';
import { permissionsOf } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import type { Db } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';

export const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
export const conflict = (code: string, message: string) =>
  new DomainError('conflict', code, message);
export const invalid = (code: string, message: string) =>
  new DomainError('validation', code, message);
export const stale = () =>
  conflict('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');

export const manages = (actor: Actor) => permissionsOf(actor.grants).includes('curriculum:manage');
/** Sees every course: those who run the curriculum, and the director. */
const seesAll = (actor: Actor) => manages(actor) || actor.grants.some((g) => g.role === 'DIRECTOR');

/** Teachers and assistants reach only the courses assigned to them; the rest is "not found". */
export const courseScope = (actor: Actor): Prisma.CourseWhereInput =>
  seesAll(actor) ? {} : { teachers: { some: { userId: actor.userId } } };

/** Writing needs the assignment itself: a director's wide view does not come with it. */
export const writeScope = (actor: Actor): Prisma.CourseWhereInput =>
  manages(actor) ? {} : { teachers: { some: { userId: actor.userId } } };

export async function findCourse(
  db: Db,
  actor: Actor,
  id: string,
  scope: Prisma.CourseWhereInput = courseScope(actor),
) {
  const course = await db.course.findFirst({
    where: { AND: [{ id }, scope] },
    include: { program: true },
  });
  if (!course) throw notFound();
  return course;
}

export async function findLesson(
  db: Db,
  actor: Actor,
  id: string,
  scope: Prisma.CourseWhereInput = courseScope(actor),
) {
  const lesson = await db.lesson.findFirst({
    where: { id, chapter: { course: scope } },
    include: { chapter: { include: { course: true } } },
  });
  if (!lesson) throw notFound();
  return lesson;
}

/** Published work is for everyone in scope; unfinished work for its author and reviewers. */
export function visibleVersions(actor: Actor): Prisma.LessonVersionWhereInput {
  if (manages(actor)) return {};
  const readable: Prisma.LessonVersionWhereInput[] = [{ status: 'PUBLISHED' }];
  if (actor.grants.some((g) => g.role === 'DIRECTOR')) readable.push({ status: 'ARCHIVED' });
  return { OR: [...readable, { authorId: actor.userId }] };
}
