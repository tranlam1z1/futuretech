import { pinLesson } from '../../academic/application/pin.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import {
  conflict,
  forbidden,
  invalid,
  isAssigned,
  isOffice,
  notFound,
  requireManage,
} from '../../academic/application/access.js';
import { findClass } from '../../academic/application/classes.js';
import { findSession } from '../../academic/application/sessions.js';
import type { Storage } from '../../curriculum/application/storage.js';
import { sanitizeLessonHtml, youtubeId } from '../../curriculum/domain/content.js';
import { isAllowed } from '../domain/hosts.js';
import { readWindow, teachWindow } from '../domain/windows.js';
import { activeHosts } from './hosts.js';

const OPEN = ['PLANNED', 'CONFIRMED'] as const;

/** Academic staff attach a published lesson of the session's own course. */
export async function attachLesson(
  ctx: IdentityContext,
  actor: Actor,
  sessionId: string,
  lessonId: string | null,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const session = await findSession(tx, actor, sessionId);
    requireManage(actor, session.class.branchId);
    if (!OPEN.some((status) => status === session.status)) {
      throw conflict('INVALID_STATE', 'Buổi học này không đổi bài được nữa');
    }
    const existing = await tx.sessionLesson.findUnique({ where: { sessionId } });
    if (existing?.versionId) throw conflict('PINNED', 'Buổi đã dạy, không đổi bài được');

    if (lessonId === null) {
      await tx.sessionLesson.deleteMany({ where: { sessionId } });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'session.lesson_detached',
        objectType: 'session',
        objectId: sessionId,
        branchId: session.class.branchId,
      });
      return { sessionId, lessonId: null, lessonTitle: null };
    }
    const lesson = await tx.lesson.findFirst({
      where: { id: lessonId, chapter: { courseId: session.class.courseId } },
    });
    if (!lesson) throw invalid('INVALID_LESSON', 'Bài giảng không thuộc khóa học của lớp');
    if (!(await tx.lessonVersion.count({ where: { lessonId, status: 'PUBLISHED' } }))) {
      throw invalid('NO_PUBLISHED_VERSION', 'Bài giảng chưa có bản công bố');
    }
    await tx.sessionLesson.upsert({
      where: { sessionId },
      create: { sessionId, lessonId, assignedBy: actor.userId },
      update: { lessonId, assignedBy: actor.userId },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'session.lesson_attached',
      objectType: 'session',
      objectId: sessionId,
      branchId: session.class.branchId,
    });
    return { sessionId, lessonId, lessonTitle: lesson.title };
  });
}

/** Session 1 gets lesson 1 of the course, session 2 lesson 2, and so on. Set ones stay. */
export async function attachInOrder(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const klass = await findClass(tx, actor, classId);
    requireManage(actor, klass.branchId);
    const lessons = await tx.lesson.findMany({
      where: { chapter: { courseId: klass.courseId }, versions: { some: { status: 'PUBLISHED' } } },
      orderBy: [{ chapter: { position: 'asc' } }, { position: 'asc' }, { title: 'asc' }],
      select: { id: true },
    });
    const sessions = await tx.classSession.findMany({
      where: { classId },
      orderBy: { number: 'asc' },
      include: { lesson: true },
    });
    let assigned = 0;
    let skipped = 0;
    for (const [index, session] of sessions.entries()) {
      if (!OPEN.some((s) => s === session.status) || session.lesson) continue;
      const lesson = lessons[index];
      if (!lesson) {
        skipped += 1;
        continue;
      }
      await tx.sessionLesson.create({
        data: { sessionId: session.id, lessonId: lesson.id, assignedBy: actor.userId },
      });
      assigned += 1;
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'class.lessons_attached',
      objectType: 'class',
      objectId: classId,
      branchId: klass.branchId,
      data: { assigned, skipped },
    });
    return { assigned, skipped };
  });
}

type Found = Awaited<ReturnType<typeof findSession>>;

/** The academic office, or the session's own teacher or assistant. Others are refused. */
async function access(db: Db, actor: Actor, session: Found) {
  const branchId = session.class.branchId;
  const office = isOffice(actor, branchId);
  const assigned = await isAssigned(db, actor, session);
  const teacher =
    assigned &&
    actor.grants.some(
      (g) => (g.role === 'TEACHER' || g.role === 'TEACHING_ASSISTANT') && g.branchId === branchId,
    );
  if (!office && !teacher)
    throw forbidden('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
  return { office, teacher };
}

const outside = () =>
  forbidden('OUTSIDE_WINDOW', 'Chưa đến hoặc đã quá thời gian được mở học liệu của buổi này');

/** What the session teaches: the pinned version, or today's published one before it starts. */
async function resolve(db: Db, sessionId: string) {
  const link = await db.sessionLesson.findUnique({
    where: { sessionId },
    include: { lesson: true },
  });
  if (!link) return null;
  const include = { items: { orderBy: { position: 'asc' }, include: { resource: true } } } as const;
  const version = link.versionId
    ? await db.lessonVersion.findUnique({ where: { id: link.versionId }, include })
    : await db.lessonVersion.findFirst({
        where: { lessonId: link.lessonId, status: 'PUBLISHED' },
        include,
      });
  return { link, version };
}

export async function getSessionLesson(ctx: IdentityContext, actor: Actor, sessionId: string) {
  const session = await findSession(ctx.prisma, actor, sessionId);
  const { office, teacher } = await access(ctx.prisma, actor, session);
  const now = Date.now();
  if (!office && !readWindow(session.startsAt, session.endsAt).contains(now)) throw outside();

  const found = await resolve(ctx.prisma, sessionId);
  if (!found) return { assigned: false as const };
  const hosts = await activeHosts(ctx.prisma);
  const log = teacher ? await ctx.prisma.learningLog.findUnique({ where: { sessionId } }) : null;
  const { link, version } = found;
  return {
    assigned: true as const,
    lessonId: link.lessonId,
    lessonTitle: link.lesson.title,
    pinned: link.versionId !== null,
    version: version && {
      id: version.id,
      number: version.number,
      title: version.title,
      // Cleaned again on the way out, whatever an older rule let through.
      content: sanitizeLessonHtml(version.content),
      items: version.items.map((item) => ({
        kind: item.kind,
        title: item.title,
        url: item.url,
        youtubeId: item.kind === 'YOUTUBE' && item.url ? youtubeId(item.url) : null,
        resourceId: item.resourceId,
        fileName: item.resource?.fileName ?? null,
        mimeType: item.resource?.mimeType ?? null,
        allowed:
          item.kind === 'LINK' && item.url ? isAllowed(item.url, hosts) : item.kind !== 'LINK',
      })),
    },
    canTeach:
      teacher &&
      session.status !== 'CANCELLED' &&
      teachWindow(session.startsAt, session.endsAt).contains(now),
    progress: log && { doneSlides: log.doneSlides, totalSlides: log.totalSlides, note: log.note },
  };
}

/** A short-lived URL, only for a file that belongs to the version this session teaches. */
export async function sessionFileUrl(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  sessionId: string,
  resourceId: string,
) {
  const session = await findSession(ctx.prisma, actor, sessionId);
  const { office } = await access(ctx.prisma, actor, session);
  if (!office && !readWindow(session.startsAt, session.endsAt).contains(Date.now()))
    throw outside();
  const found = await resolve(ctx.prisma, sessionId);
  const item = found?.version?.items.find((i) => i.resourceId === resourceId);
  if (!item?.resource || item.resource.status !== 'READY') throw notFound();
  return { url: await storage.downloadUrl(item.resource) };
}

/** Slides done and a private note. The teacher only, inside the teaching window. */
export async function saveProgress(
  ctx: IdentityContext,
  actor: Actor,
  sessionId: string,
  input: { doneSlides: number[]; totalSlides: number; note?: string | null },
  meta: RequestMeta,
) {
  const unique = new Set(input.doneSlides);
  if (
    unique.size !== input.doneSlides.length ||
    input.doneSlides.some((n) => n >= input.totalSlides)
  ) {
    throw invalid('INVALID_PROGRESS', 'Danh sách slide đã dạy không hợp lệ');
  }
  await ctx.prisma.$transaction(async (tx) => {
    const session = await findSession(tx, actor, sessionId);
    const { teacher } = await access(tx, actor, session);
    if (!teacher || session.teacherId !== actor.userId) {
      throw forbidden('FORBIDDEN', 'Chỉ giáo viên của buổi được ghi tiến độ');
    }
    if (session.status === 'CANCELLED') {
      throw conflict('SESSION_CANCELLED', 'Buổi học đã hủy');
    }
    if (!teachWindow(session.startsAt, session.endsAt).contains(Date.now())) throw outside();
    // Teaching has begun: from now on this session keeps the version it is taught with.
    await pinLesson(tx, sessionId);
    const data = {
      authorId: actor.userId,
      doneSlides: [...unique].sort((a, b) => a - b),
      totalSlides: input.totalSlides,
      note: input.note?.trim() || null,
    };
    await tx.learningLog.upsert({
      where: { sessionId },
      create: { sessionId, ...data },
      update: data,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'session.progress_saved',
      objectType: 'session',
      objectId: sessionId,
      branchId: session.class.branchId,
      data: { done: unique.size, total: input.totalSlides },
    });
  });
  return { ok: true };
}
