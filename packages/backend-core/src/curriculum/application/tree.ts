import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { type Page, paging } from '../../identity/application/users.js';
import {
  courseScope,
  conflict,
  findCourse,
  invalid,
  manages,
  notFound,
  stale,
  writeScope,
} from './access.js';

const audit = (db: Db, meta: RequestMeta, actor: Actor, action: string, objectId: string) =>
  recordAudit(db, meta, {
    actorId: actor.userId,
    action,
    objectType: action.split('.')[0]!,
    objectId,
  });

async function unique<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw conflict('DUPLICATE_CODE', 'Mã này đã được dùng');
  }
}

const programFields = {
  id: true,
  code: true,
  name: true,
  area: true,
  active: true,
  version: true,
} as const;
const courseFields = {
  id: true,
  programId: true,
  code: true,
  name: true,
  level: true,
  ageMin: true,
  ageMax: true,
  prerequisiteId: true,
  active: true,
  version: true,
} as const;

export async function listPrograms(ctx: IdentityContext, actor: Actor) {
  const scope = courseScope(actor);
  const items = await ctx.prisma.program.findMany({
    where: manages(actor) ? {} : { courses: { some: scope } },
    select: {
      ...programFields,
      courses: {
        where: scope,
        select: courseFields,
        orderBy: [{ level: 'asc' }, { code: 'asc' }],
      },
    },
    orderBy: { code: 'asc' },
  });
  return { items };
}

export async function createProgram(
  ctx: IdentityContext,
  actor: Actor,
  input: { code: string; name: string; area: string },
  meta: RequestMeta,
) {
  return unique(
    ctx.prisma.$transaction(async (tx) => {
      const program = await tx.program.create({ data: input, select: programFields });
      await audit(tx, meta, actor, 'program.created', program.id);
      return program;
    }),
  );
}

export async function updateProgram(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  { version, ...input }: { name: string; area: string; active: boolean; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.program.updateMany({
      where: { id, version },
      data: { ...input, version: { increment: 1 } },
    });
    if (count === 0) {
      if (!(await tx.program.count({ where: { id } }))) throw notFound();
      throw stale();
    }
    await audit(tx, meta, actor, 'program.updated', id);
    return tx.program.findUniqueOrThrow({ where: { id }, select: programFields });
  });
}

export interface CourseFields {
  name: string;
  level: number;
  ageMin: number;
  ageMax: number;
  prerequisiteId?: string | null;
}

/** The prerequisite must exist and must not lead back to this course. */
async function checkPathway(db: Db, courseId: string | null, prerequisiteId?: string | null) {
  const seen = new Set<string>(courseId ? [courseId] : []);
  for (let next = prerequisiteId; next;) {
    if (seen.has(next)) throw invalid('PATHWAY_LOOP', 'Lộ trình bị lặp vòng');
    seen.add(next);
    const course: { prerequisiteId: string | null } | null = await db.course.findUnique({
      where: { id: next },
      select: { prerequisiteId: true },
    });
    if (!course) throw invalid('INVALID_PREREQUISITE', 'Khóa tiên quyết không tồn tại');
    next = course.prerequisiteId;
  }
}

export async function createCourse(
  ctx: IdentityContext,
  actor: Actor,
  input: CourseFields & { programId: string; code: string },
  meta: RequestMeta,
) {
  return unique(
    ctx.prisma.$transaction(async (tx) => {
      if (!(await tx.program.count({ where: { id: input.programId, active: true } }))) {
        throw invalid('INVALID_PROGRAM', 'Chương trình không tồn tại hoặc đã ngừng');
      }
      await checkPathway(tx, null, input.prerequisiteId);
      const course = await tx.course.create({ data: input, select: courseFields });
      await audit(tx, meta, actor, 'course.created', course.id);
      return course;
    }),
  );
}

export async function updateCourse(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  { version, ...input }: CourseFields & { active: boolean; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    // Two edits could otherwise each add one half of a loop.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('curriculum.pathway'))`;
    await findCourse(tx, actor, id);
    await checkPathway(tx, id, input.prerequisiteId);
    const { count } = await tx.course.updateMany({
      where: { id, version },
      data: { ...input, prerequisiteId: input.prerequisiteId ?? null, version: { increment: 1 } },
    });
    if (count === 0) throw stale();
    await audit(tx, meta, actor, 'course.updated', id);
    return tx.course.findUniqueOrThrow({ where: { id }, select: courseFields });
  });
}

const TEACHING: Prisma.UserWhereInput = {
  disabledAt: null,
  grants: { some: { role: { in: ['TEACHER', 'TEACHING_ASSISTANT'] } } },
};

export async function listTeachers(ctx: IdentityContext) {
  const items = await ctx.prisma.user.findMany({
    where: TEACHING,
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  return { items };
}

export async function setCourseTeachers(
  ctx: IdentityContext,
  actor: Actor,
  courseId: string,
  userIds: string[],
  meta: RequestMeta,
) {
  const ids = [...new Set(userIds)];
  await ctx.prisma.$transaction(async (tx) => {
    await findCourse(tx, actor, courseId);
    const eligible = await tx.user.count({ where: { AND: [{ id: { in: ids } }, TEACHING] } });
    if (eligible !== ids.length) {
      throw invalid('INVALID_TEACHER', 'Chỉ gán được giáo viên hoặc trợ giảng đang hoạt động');
    }
    await tx.courseTeacher.deleteMany({ where: { courseId } });
    await tx.courseTeacher.createMany({ data: ids.map((userId) => ({ courseId, userId })) });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'course.teachers_changed',
      objectType: 'course',
      objectId: courseId,
      data: { userIds: ids },
    });
  });
  return { ok: true };
}

export async function getCourse(ctx: IdentityContext, actor: Actor, id: string) {
  const { program, ...course } = await findCourse(ctx.prisma, actor, id);
  const chapters = await ctx.prisma.chapter.findMany({
    where: { courseId: id },
    orderBy: [{ position: 'asc' }, { title: 'asc' }],
    include: {
      lessons: {
        orderBy: [{ position: 'asc' }, { title: 'asc' }],
        include: { versions: { select: { status: true, authorId: true } } },
      },
    },
  });
  const teachers = manages(actor)
    ? await ctx.prisma.courseTeacher.findMany({
        where: { courseId: id },
        select: { user: { select: { id: true, name: true } } },
      })
    : [];
  return {
    id: course.id,
    programId: course.programId,
    programName: program.name,
    code: course.code,
    name: course.name,
    level: course.level,
    ageMin: course.ageMin,
    ageMax: course.ageMax,
    prerequisiteId: course.prerequisiteId,
    active: course.active,
    version: course.version,
    teachers: teachers.map((t) => t.user),
    chapters: chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      position: chapter.position,
      lessons: chapter.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        position: lesson.position,
        tags: lesson.tags,
        published: lesson.versions.some((v) => v.status === 'PUBLISHED'),
        openStatus:
          lesson.versions.find(
            (v) =>
              (v.status === 'DRAFT' || v.status === 'IN_REVIEW') &&
              (manages(actor) || v.authorId === actor.userId),
          )?.status ?? null,
      })),
    })),
  };
}

export async function createChapter(
  ctx: IdentityContext,
  actor: Actor,
  courseId: string,
  input: { title: string },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await findCourse(tx, actor, courseId);
    const position = (await tx.chapter.count({ where: { courseId } })) + 1;
    const chapter = await tx.chapter.create({ data: { courseId, position, ...input } });
    await audit(tx, meta, actor, 'chapter.created', chapter.id);
    return chapter;
  });
}

export async function updateChapter(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { title: string; position: number },
  meta: RequestMeta,
): Promise<void> {
  await ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.chapter.updateMany({
      where: { id, course: courseScope(actor) },
      data: input,
    });
    if (count === 0) throw notFound();
    await audit(tx, meta, actor, 'chapter.updated', id);
  });
}

export async function createLesson(
  ctx: IdentityContext,
  actor: Actor,
  chapterId: string,
  input: { title: string; tags: string[] },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const chapter = await tx.chapter.findFirst({
      where: { id: chapterId, course: writeScope(actor) },
    });
    if (!chapter) throw notFound();
    const position = (await tx.lesson.count({ where: { chapterId } })) + 1;
    const lesson = await tx.lesson.create({ data: { chapterId, position, ...input } });
    await audit(tx, meta, actor, 'lesson.created', lesson.id);
    return lesson;
  });
}

export async function updateLesson(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { title: string; position: number; tags: string[] },
  meta: RequestMeta,
): Promise<void> {
  await ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.lesson.updateMany({
      where: { id, chapter: { course: courseScope(actor) } },
      data: input,
    });
    if (count === 0) throw notFound();
    await audit(tx, meta, actor, 'lesson.updated', id);
  });
}

export async function searchLessons(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & { search?: string; tag?: string },
) {
  const where: Prisma.LessonWhereInput = {
    chapter: { course: courseScope(actor) },
    ...(query.search ? { title: { contains: query.search, mode: 'insensitive' } } : {}),
    ...(query.tag ? { tags: { has: query.tag.toLowerCase() } } : {}),
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.lesson.findMany({
      where,
      include: { chapter: { include: { course: true } } },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      ...paging(query),
    }),
    ctx.prisma.lesson.count({ where }),
  ]);
  return {
    items: rows.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      tags: lesson.tags,
      courseId: lesson.chapter.courseId,
      courseName: lesson.chapter.course.name,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}
