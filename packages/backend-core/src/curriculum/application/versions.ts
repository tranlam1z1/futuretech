import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { DomainError } from '../../identity/domain/errors.js';
import { sanitizeLessonHtml, youtubeId } from '../domain/content.js';
import {
  conflict,
  courseScope,
  findLesson,
  invalid,
  manages,
  notFound,
  stale,
  visibleVersions,
  writeScope,
} from './access.js';
import { readableResources } from './resources.js';

export interface ItemInput {
  kind: 'FILE' | 'LINK' | 'YOUTUBE';
  title: string;
  url?: string | null;
  resourceId?: string | null;
}

export async function getLesson(ctx: IdentityContext, actor: Actor, id: string) {
  const lesson = await findLesson(ctx.prisma, actor, id);
  const versions = await ctx.prisma.lessonVersion.findMany({
    where: { AND: [{ lessonId: id }, visibleVersions(actor)] },
    orderBy: { number: 'desc' },
  });
  const authors = await ctx.prisma.user.findMany({
    where: { id: { in: versions.map((v) => v.authorId) } },
    select: { id: true, name: true },
  });
  const names = new Map(authors.map((a) => [a.id, a.name]));
  return {
    id: lesson.id,
    title: lesson.title,
    tags: lesson.tags,
    courseId: lesson.chapter.courseId,
    courseName: lesson.chapter.course.name,
    versions: versions.map((v) => ({
      id: v.id,
      number: v.number,
      status: v.status,
      authorName: names.get(v.authorId) ?? '',
      // Review feedback is between the author and the reviewers.
      reviewNote: manages(actor) || v.authorId === actor.userId ? v.reviewNote : null,
    })),
  };
}

const withItems = {
  items: { orderBy: { position: 'asc' }, include: { resource: true } },
} as const;

async function findVersion(db: Db, actor: Actor, id: string) {
  const version = await db.lessonVersion.findFirst({
    where: {
      AND: [{ id, lesson: { chapter: { course: courseScope(actor) } } }, visibleVersions(actor)],
    },
    include: withItems,
  });
  if (!version) throw notFound();
  return version;
}

type Row = Prisma.LessonVersionGetPayload<{ include: typeof withItems }>;

function view(actor: Actor, v: Row) {
  const own = v.authorId === actor.userId;
  return {
    id: v.id,
    lessonId: v.lessonId,
    number: v.number,
    status: v.status,
    title: v.title,
    // Cleaned again on the way out, in case an older rule let something through.
    content: sanitizeLessonHtml(v.content),
    parts: v.parts,
    revision: v.revision,
    reviewNote: own || manages(actor) ? v.reviewNote : null,
    items: v.items.map((item) => ({
      kind: item.kind,
      title: item.title,
      url: item.url,
      youtubeId: item.kind === 'YOUTUBE' && item.url ? youtubeId(item.url) : null,
      resourceId: item.resourceId,
      fileName: item.resource?.fileName ?? null,
      mimeType: item.resource?.mimeType ?? null,
    })),
    canEdit: own && v.status === 'DRAFT',
    canReview: manages(actor) && !own && v.status === 'IN_REVIEW',
    canArchive: manages(actor) && v.status === 'PUBLISHED',
    canDiscard: (own || manages(actor)) && (v.status === 'DRAFT' || v.status === 'IN_REVIEW'),
  };
}

export async function getVersion(ctx: IdentityContext, actor: Actor, id: string) {
  return view(actor, await findVersion(ctx.prisma, actor, id));
}

/** Serialises everything that changes which versions of a lesson are open or published. */
const lockLesson = (db: Db, lessonId: string) =>
  db.$queryRaw`SELECT id FROM lessons WHERE id = ${lessonId}::uuid FOR UPDATE`;

const audit = (db: Db, meta: RequestMeta, actor: Actor, action: string, objectId: string) =>
  recordAudit(db, meta, { actorId: actor.userId, action, objectType: 'lesson_version', objectId });

/** A new draft starts from what is published now. */
export async function createDraft(
  ctx: IdentityContext,
  actor: Actor,
  lessonId: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await lockLesson(tx, lessonId);
    const lesson = await findLesson(tx, actor, lessonId, writeScope(actor));
    if (
      await tx.lessonVersion.count({
        where: { lessonId, status: { in: ['DRAFT', 'IN_REVIEW'] } },
      })
    ) {
      throw conflict('DRAFT_EXISTS', 'Bài này đang có một bản nháp chưa công bố');
    }
    const published = await tx.lessonVersion.findFirst({
      where: { lessonId, status: 'PUBLISHED' },
      include: withItems,
    });
    const last = await tx.lessonVersion.aggregate({
      where: { lessonId },
      _max: { number: true },
    });
    const version = await tx.lessonVersion.create({
      data: {
        lessonId,
        number: (last._max.number ?? 0) + 1,
        title: published?.title ?? lesson.title,
        content: published?.content ?? '',
        parts: published?.parts ?? [],
        authorId: actor.userId,
        items: {
          create: (published?.items ?? []).map(({ position, kind, title, url, resourceId }) => ({
            position,
            kind,
            title,
            url,
            resourceId,
          })),
        },
      },
      include: withItems,
    });
    await audit(tx, meta, actor, 'lesson.draft_created', version.id);
    return view(actor, version);
  });
}

async function checkItems(
  db: Db,
  actor: Actor,
  courseId: string,
  versionId: string,
  items: ItemInput[],
) {
  return Promise.all(
    items.map(async (item, index) => {
      const base = { position: index + 1, kind: item.kind, title: item.title };
      if (item.kind === 'FILE') {
        // A file the draft already carries stays usable after its source is archived.
        // Two queries, not an OR: Prisma drops an empty relation filter inside OR.
        const resourceId = item.resourceId ?? '';
        const carried = await db.lessonItem.count({ where: { versionId, resourceId } });
        const usable =
          carried ||
          (await db.resource.count({
            where: {
              AND: [{ id: resourceId, courseId, status: 'READY' }, readableResources(actor)],
            },
          }));
        if (!usable) throw invalid('INVALID_FILE', 'Tệp không dùng được cho bài này');
        return { ...base, resourceId: item.resourceId! };
      }
      const url = item.url ?? '';
      const valid =
        item.kind === 'YOUTUBE' ? youtubeId(url) !== null : /^https:\/\/[^\s]+$/i.test(url);
      if (!valid) {
        throw invalid('INVALID_LINK', 'Liên kết phải bắt đầu bằng https:// và đúng loại');
      }
      return { ...base, url };
    }),
  );
}

export async function saveDraft(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: {
    title: string;
    content: string;
    parts?: string[];
    items: ItemInput[];
    revision: number;
  },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const current = await findVersion(tx, actor, id);
    await findLesson(tx, actor, current.lessonId, writeScope(actor));
    if (current.authorId !== actor.userId) {
      throw new DomainError('forbidden', 'FORBIDDEN', 'Chỉ người soạn được sửa bản nháp');
    }
    const { count } = await tx.lessonVersion.updateMany({
      where: { id, revision: input.revision, status: 'DRAFT' },
      data: {
        title: input.title,
        content: sanitizeLessonHtml(input.content),
        parts: input.parts,
        revision: { increment: 1 },
      },
    });
    if (count === 0) throw stale();
    const { chapter } = await tx.lesson.findUniqueOrThrow({
      where: { id: current.lessonId },
      include: { chapter: true },
    });
    const items = await checkItems(tx, actor, chapter.courseId, id, input.items);
    await tx.lessonItem.deleteMany({ where: { versionId: id } });
    await tx.lessonItem.createMany({ data: items.map((item) => ({ ...item, versionId: id })) });
    await audit(tx, meta, actor, 'lesson.draft_saved', id);
    return view(actor, await findVersion(tx, actor, id));
  });
}

export type Transition = 'submit' | 'publish' | 'reject' | 'archive';

const FROM = {
  submit: 'DRAFT',
  publish: 'IN_REVIEW',
  reject: 'IN_REVIEW',
  archive: 'PUBLISHED',
} as const;
const TO = {
  submit: 'IN_REVIEW',
  publish: 'PUBLISHED',
  reject: 'DRAFT',
  archive: 'ARCHIVED',
} as const;

export async function moveVersion(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  change: Transition,
  meta: RequestMeta,
  review: { revision?: number; note?: string } = {},
) {
  return ctx.prisma.$transaction(async (tx) => {
    const { lessonId } = await findVersion(tx, actor, id);
    await lockLesson(tx, lessonId);
    const version = await findVersion(tx, actor, id); // re-read under the lock
    const own = version.authorId === actor.userId;
    if (change === 'submit') await findLesson(tx, actor, lessonId, writeScope(actor));
    if (change === 'submit' && !own) {
      throw new DomainError('forbidden', 'FORBIDDEN', 'Chỉ người soạn được gửi duyệt');
    }
    if ((change === 'publish' || change === 'reject') && own) {
      throw new DomainError('forbidden', 'OWN_VERSION', 'Không thể tự duyệt bài của mình');
    }
    if (version.status !== FROM[change]) {
      throw conflict('INVALID_STATE', 'Trạng thái bài đã thay đổi, vui lòng tải lại');
    }
    // A decision applies to the text the reviewer had on screen.
    if ((change === 'publish' || change === 'reject') && version.revision !== review.revision) {
      throw stale();
    }
    if (change === 'publish') {
      await tx.lessonVersion.updateMany({
        where: { lessonId, status: 'PUBLISHED' },
        data: { status: 'ARCHIVED' },
      });
    }
    await tx.lessonVersion.update({
      where: { id },
      data: {
        status: TO[change],
        revision: { increment: 1 },
        ...(change === 'publish'
          ? { publishedAt: new Date(), reviewedBy: actor.userId, reviewNote: null }
          : {}),
        ...(change === 'reject' ? { reviewedBy: actor.userId, reviewNote: review.note } : {}),
      },
    });
    await audit(tx, meta, actor, `lesson.${change}`, id);
    return { id, status: TO[change] };
  });
}

/** Removes an unpublished version, so an abandoned draft cannot block a lesson for good. */
export async function discardDraft(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
): Promise<void> {
  await ctx.prisma.$transaction(async (tx) => {
    const { lessonId } = await findVersion(tx, actor, id);
    await lockLesson(tx, lessonId);
    const version = await findVersion(tx, actor, id);
    if (!manages(actor)) {
      await findLesson(tx, actor, lessonId, writeScope(actor));
      if (version.authorId !== actor.userId) throw notFound();
    }
    if (version.status !== 'DRAFT' && version.status !== 'IN_REVIEW') {
      throw conflict('INVALID_STATE', 'Chỉ bỏ được bản chưa công bố');
    }
    await tx.lessonVersion.delete({ where: { id } });
    await audit(tx, meta, actor, 'lesson.draft_discarded', id);
  });
}
