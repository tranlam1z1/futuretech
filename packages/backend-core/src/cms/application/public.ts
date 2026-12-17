import { sanitizeLessonHtml } from '../../curriculum/domain/content.js';
import type { IdentityContext } from '../../identity/application/context.js';
import { DomainError } from '../../identity/domain/errors.js';
import { vnDay } from '../../vn-day.js';
import { type Snapshot } from './pages.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy trang');
const include = { course: { include: { program: true } } } as const;

type Row = NonNullable<Awaited<ReturnType<typeof load>>>;
const load = (ctx: IdentityContext, slug: string) =>
  ctx.prisma.sitePage.findUnique({ where: { slug }, include });

/** A published page, as visitors see it. A course page also needs its course to be running. */
function visible(row: Row): row is Row & { published: object; publishedAt: Date } {
  return (
    row.status === 'PUBLISHED' &&
    !!row.published &&
    !!row.publishedAt &&
    (row.kind !== 'COURSE' || !!row.course?.active)
  );
}

function shape(row: Row & { published: object; publishedAt: Date }) {
  const live = row.published as unknown as Snapshot;
  return {
    slug: row.slug,
    kind: row.kind,
    title: live.title,
    summary: live.summary,
    // Cleaned again on the way out: a row written by anything but the CMS stays harmless.
    body: sanitizeLessonHtml(live.body),
    seoTitle: live.seoTitle,
    seoDescription: live.seoDescription,
    publishedAt: row.publishedAt.toISOString(),
    category: row.category,
    tags: row.tags,
    course: row.course
      ? {
          name: row.course.name,
          level: row.course.level,
          ageMin: row.course.ageMin,
          ageMax: row.course.ageMax,
          programName: row.course.program.name,
        }
      : null,
  };
}

type Lang = 'vi' | 'en';

/**
 * The English text of page `slug` is the published page `en-<slug>`. It only replaces the text:
 * address, kind, course and dates stay those of the original.
 */
async function translate(
  ctx: IdentityContext,
  lang: Lang,
  pages: ReturnType<typeof shape>[],
): Promise<ReturnType<typeof shape>[]> {
  if (lang !== 'en') return pages;
  const rows = await ctx.prisma.sitePage.findMany({
    where: { slug: { in: pages.map((p) => `en-${p.slug}`) }, kind: 'PAGE', status: 'PUBLISHED' },
    include,
  });
  const english = new Map(rows.filter(visible).map((row) => [row.slug, shape(row)]));
  return pages.map((page) => {
    const found = english.get(`en-${page.slug}`);
    if (!found) return page;
    const { title, summary, body, seoTitle, seoDescription } = found;
    return { ...page, title, summary, body, seoTitle, seoDescription };
  });
}

export async function getPublicPage(ctx: IdentityContext, slug: string, lang: Lang = 'vi') {
  const row = await load(ctx, slug);
  if (!row || !visible(row)) throw notFound();
  const [page] = await translate(ctx, lang, [shape(row)]);
  return page!;
}

const liveWhere = {
  status: 'PUBLISHED' as const,
  OR: [{ kind: { not: 'COURSE' as const } }, { course: { active: true } }],
};

export async function listPublicPages(
  ctx: IdentityContext,
  query: {
    kind: 'POST' | 'COURSE';
    page: number;
    pageSize: number;
    category?: string;
    tag?: string;
    lang?: Lang;
  },
) {
  const where = {
    ...liveWhere,
    kind: query.kind,
    ...(query.category ? { category: query.category } : {}),
    ...(query.tag ? { tags: { has: query.tag } } : {}),
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.sitePage.findMany({
      where,
      include,
      orderBy:
        query.kind === 'POST'
          ? { publishedAt: 'desc' }
          : [{ course: { level: 'asc' } }, { slug: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    ctx.prisma.sitePage.count({ where }),
  ]);
  // `body: undefined` drops the text from the JSON: lists carry summaries only.
  const shown = await translate(ctx, query.lang ?? 'vi', rows.filter(visible).map(shape));
  const items = shown.map((page) => ({ ...page, body: undefined }));
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function publicSitemap(ctx: IdentityContext) {
  const rows = await ctx.prisma.sitePage.findMany({
    // Translations have no address of their own worth indexing.
    where: { ...liveWhere, NOT: { kind: 'PAGE', slug: { startsWith: 'en-' } } },
    select: { slug: true, kind: true, publishedAt: true },
    orderBy: { publishedAt: 'desc' },
    take: 2000,
  });
  return {
    items: rows.flatMap((r) =>
      r.publishedAt
        ? [{ slug: r.slug, kind: r.kind, publishedAt: r.publishedAt.toISOString() }]
        : [],
    ),
  };
}

/** Open branches, by the code the sign-up form sends. */
export async function publicBranches(ctx: IdentityContext) {
  const rows = await ctx.prisma.branch.findMany({
    where: { active: true },
    select: { code: true, name: true, address: true },
    orderBy: { name: 'asc' },
    take: 500,
  });
  return { items: rows };
}

const SCHEDULE_DAYS = 90;
/** Classes about to open: no teachers, no students, and only whether a seat is left. */
export async function publicSchedule(ctx: IdentityContext, branchId?: string) {
  const from = vnDay();
  const to = new Date(from.getTime() + SCHEDULE_DAYS * 24 * 3600_000);
  const rows = await ctx.prisma.schoolClass.findMany({
    where: {
      active: true,
      startDate: { gte: from, lte: to },
      branch: { active: true },
      course: { active: true },
      ...(branchId ? { branchId } : {}),
    },
    include: { course: true, branch: true },
    orderBy: [{ startDate: 'asc' }, { code: 'asc' }],
    take: 100,
  });
  const taken = await ctx.prisma.enrollment.groupBy({
    by: ['classId'],
    where: { classId: { in: rows.map((r) => r.id) }, status: { in: ['PENDING', 'ACTIVE'] } },
    _count: true,
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      className: r.name,
      courseName: r.course.name,
      branchCode: r.branch.code,
      branchName: r.branch.name,
      branchAddress: r.branch.address,
      startDate: r.startDate.toISOString().slice(0, 10),
      hasSeats: (taken.find((t) => t.classId === r.id)?._count ?? 0) < r.capacity,
    })),
  };
}
