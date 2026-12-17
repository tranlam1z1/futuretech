import type { CreatePageInput, UpdatePageInput } from '@futuretech/contracts';
import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { type Page, paging, requireScope } from '../../identity/application/users.js';
import { sanitizeLessonHtml } from '../../curriculum/domain/content.js';
import { DomainError } from '../../identity/domain/errors.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
const conflict = (code: string, message: string) => new DomainError('conflict', code, message);
const stale = () => conflict('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');

/** What visitors see: the five fields copied at publication time. */
export type Snapshot = {
  title: string;
  summary: string | null;
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
};
type Row = Prisma.SitePageGetPayload<{ include: { course: true } }>;

const snapshotOf = (p: {
  title: string;
  summary: string | null;
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
}): Snapshot => ({
  title: p.title,
  summary: p.summary,
  body: p.body,
  seoTitle: p.seoTitle,
  seoDescription: p.seoDescription,
});

export function view(row: Row) {
  const live = row.published as unknown as Snapshot | null;
  const draft = snapshotOf(row);
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    courseId: row.courseId,
    courseName: row.course?.name ?? null,
    ...draft,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    changed: !live || (Object.keys(draft) as (keyof Snapshot)[]).some((k) => live[k] !== draft[k]),
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
  };
}
const include = { course: true } as const;

async function find(db: IdentityContext['prisma'] | Prisma.TransactionClient, id: string) {
  const row = await db.sitePage.findUnique({ where: { id }, include });
  if (!row) throw notFound();
  return row;
}

export async function listPages(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & {
    kind?: 'PAGE' | 'POST' | 'COURSE';
    status?: 'DRAFT' | 'PUBLISHED';
    search?: string;
  },
) {
  requireScope(actor, 'cms:read');
  const where: Prisma.SitePageWhereInput = {
    ...(query.kind ? { kind: query.kind } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search.toLowerCase() } },
          ],
        }
      : {}),
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.sitePage.findMany({
      where,
      include,
      orderBy: { updatedAt: 'desc' },
      ...paging(query),
    }),
    ctx.prisma.sitePage.count({ where }),
  ]);
  return { items: rows.map(view), total, page: query.page, pageSize: query.pageSize };
}

/** Courses a course page can be written for. Writers need no curriculum permission for this. */
export async function listCoursesForPages(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'cms:read');
  const rows = await ctx.prisma.course.findMany({
    where: { active: true },
    include: { program: true, sitePage: { select: { id: true } } },
    orderBy: [{ program: { name: 'asc' } }, { level: 'asc' }],
    take: 500,
  });
  return {
    items: rows.map((c) => ({
      id: c.id,
      name: c.name,
      programName: c.program.name,
      hasPage: !!c.sitePage,
    })),
  };
}

export async function getPage(ctx: IdentityContext, actor: Actor, id: string) {
  requireScope(actor, 'cms:read');
  return view(await find(ctx.prisma, id));
}

export async function createPage(
  ctx: IdentityContext,
  actor: Actor,
  input: CreatePageInput,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:author');
  return ctx.prisma.$transaction(async (tx) => {
    if (input.courseId) {
      if (!(await tx.course.findUnique({ where: { id: input.courseId } }))) throw notFound();
      if (await tx.sitePage.findUnique({ where: { courseId: input.courseId } })) {
        throw conflict('COURSE_PAGE_EXISTS', 'Khóa học này đã có trang');
      }
    }
    if (await tx.sitePage.findUnique({ where: { slug: input.slug } })) {
      throw conflict('SLUG_TAKEN', 'Đường dẫn này đã được dùng');
    }
    const row = await tx.sitePage
      .create({
        data: {
          slug: input.slug,
          kind: input.kind,
          courseId: input.courseId ?? null,
          title: input.title,
          summary: input.summary ?? null,
          body: sanitizeLessonHtml(input.body),
          seoTitle: input.seoTitle ?? null,
          seoDescription: input.seoDescription ?? null,
          createdBy: actor.userId,
        },
        include,
      })
      // Two people choosing the same slug or course at once: the database has the last word.
      .catch((error: { code?: string }) => {
        if (error.code === 'P2002')
          throw conflict('SLUG_TAKEN', 'Đường dẫn hoặc khóa học đã có trang');
        throw error;
      });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.page_created',
      objectType: 'site_page',
      objectId: row.id,
      data: { kind: row.kind },
    });
    return view(row);
  });
}

export async function updatePage(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: UpdatePageInput,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:author');
  return ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.sitePage.updateMany({
      where: { id, version: input.version },
      data: {
        title: input.title,
        summary: input.summary ?? null,
        body: sanitizeLessonHtml(input.body),
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        version: { increment: 1 },
      },
    });
    if (count === 0) {
      await find(tx, id);
      throw stale();
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.page_updated',
      objectType: 'site_page',
      objectId: id,
    });
    return view(await find(tx, id));
  });
}

async function setStatus(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  version: number,
  publish: boolean,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:publish');
  return ctx.prisma.$transaction(async (tx) => {
    const row = await find(tx, id);
    if (row.version !== version) throw stale();
    if (publish && row.kind === 'COURSE' && !row.course?.active) {
      throw conflict('COURSE_INACTIVE', 'Khóa học đã tắt, không đăng trang được');
    }
    const { count } = await tx.sitePage.updateMany({
      where: { id, version },
      data: publish
        ? {
            status: 'PUBLISHED',
            published: snapshotOf(row),
            publishedAt: new Date(),
            publishedBy: actor.userId,
            version: { increment: 1 },
          }
        : { status: 'DRAFT', publishAt: null, version: { increment: 1 } },
    });
    if (publish && count > 0) {
      await tx.pageRevision.create({ data: { pageId: id, snapshot: snapshotOf(row) } });
    }
    if (count === 0) throw stale();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: publish ? 'cms.page_published' : 'cms.page_unpublished',
      objectType: 'site_page',
      objectId: id,
    });
    return view(await find(tx, id));
  });
}

export const publishPage = (
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  version: number,
  meta: RequestMeta,
) => setStatus(ctx, actor, id, version, true, meta);
export const unpublishPage = (
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  version: number,
  meta: RequestMeta,
) => setStatus(ctx, actor, id, version, false, meta);
