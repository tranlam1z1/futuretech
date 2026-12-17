import type { PageMetaInput } from '@futuretech/contracts';
import type { Prisma, PrismaClient } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { vnDay } from '../../vn-day.js';
import type { Snapshot } from './pages.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy trang');

export async function pageExtras(ctx: IdentityContext, actor: Actor, id: string) {
  requireScope(actor, 'cms:read');
  const page = await ctx.prisma.sitePage.findUnique({ where: { id } });
  if (!page) throw notFound();
  const revisions = await ctx.prisma.pageRevision.findMany({
    where: { pageId: id },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  return {
    category: page.category,
    tags: page.tags,
    publishAt: page.publishAt?.toISOString() ?? null,
    showPrices: page.showPrices,
    revisions: revisions.map((r) => ({
      id: r.id,
      title: (r.snapshot as unknown as Snapshot).title,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** Category, tags, price display and the publication time: all of it reaches visitors. */
export async function savePageMeta(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: PageMetaInput,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:publish');
  if (!(await ctx.prisma.sitePage.findUnique({ where: { id } }))) throw notFound();
  await ctx.prisma.$transaction(async (tx) => {
    await tx.sitePage.update({
      where: { id },
      data: {
        category: input.category,
        tags: input.tags,
        showPrices: input.showPrices,
        publishAt: input.publishAt ? new Date(input.publishAt) : null,
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.page_meta_saved',
      objectType: 'site_page',
      objectId: id,
    });
  });
  return pageExtras(ctx, actor, id);
}

/** Puts an earlier published text back into the draft. Visitors see nothing until it is published. */
export async function restoreRevision(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  revisionId: string,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:author');
  const revision = await ctx.prisma.pageRevision.findFirst({
    where: { id: revisionId, pageId: id },
  });
  if (!revision) throw notFound();
  const live = revision.snapshot as unknown as Snapshot;
  await ctx.prisma.$transaction(async (tx) => {
    await tx.sitePage.update({ where: { id }, data: { ...live, version: { increment: 1 } } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.page_restored',
      objectType: 'site_page',
      objectId: id,
    });
  });
  return pageExtras(ctx, actor, id);
}

/** For the worker: publishes drafts whose time has come. */
export async function publishDue(prisma: PrismaClient, now = new Date()) {
  const due = await prisma.sitePage.findMany({
    where: { publishAt: { lte: now } },
    include: { course: true },
    take: 100,
  });
  let published = 0;
  for (const page of due) {
    if (page.kind === 'COURSE' && !page.course?.active) continue;
    const snapshot: Snapshot = {
      title: page.title,
      summary: page.summary,
      body: page.body,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
    };
    await prisma.$transaction(async (tx) => {
      // Claimed by clearing the time, so a second worker does nothing.
      const { count } = await tx.sitePage.updateMany({
        where: { id: page.id, publishAt: page.publishAt },
        data: {
          publishAt: null,
          status: 'PUBLISHED',
          published: snapshot as unknown as Prisma.InputJsonValue,
          publishedAt: now,
          version: { increment: 1 },
        },
      });
      if (count === 0) return;
      await tx.pageRevision.create({
        data: { pageId: page.id, snapshot: snapshot as unknown as Prisma.InputJsonValue },
      });
      published += 1;
    });
  }
  return published;
}

/** Public: upcoming classes of the page's course, and its prices when staff chose to show them. */
export async function courseFacts(ctx: IdentityContext, slug: string) {
  const page = await ctx.prisma.sitePage.findUnique({
    where: { slug },
    include: { course: true },
  });
  if (!page || page.status !== 'PUBLISHED' || !page.course?.active) throw notFound();
  const today = vnDay();
  const [classes, plans] = await Promise.all([
    ctx.prisma.schoolClass.findMany({
      where: {
        courseId: page.course.id,
        active: true,
        startDate: { gte: today },
        branch: { active: true },
      },
      include: { branch: true },
      orderBy: { startDate: 'asc' },
      take: 10,
    }),
    page.showPrices
      ? ctx.prisma.feePlan.findMany({
          where: {
            courseId: page.course.id,
            branchId: null,
            active: true,
            validFrom: { lte: today },
            OR: [{ validTo: null }, { validTo: { gte: today } }],
          },
          orderBy: { amount: 'asc' },
        })
      : [],
  ]);
  // Walked over all courses at once; `seen` stops a mistaken loop of prerequisites.
  const all = await ctx.prisma.course.findMany({
    where: { programId: page.course.programId, active: true },
    select: { id: true, name: true, prerequisiteId: true },
    orderBy: { level: 'asc' },
  });
  const seen = new Set([page.course.id]);
  const before: string[] = [];
  let previous = page.course.prerequisiteId;
  while (previous && !seen.has(previous)) {
    seen.add(previous);
    const found = all.find((c) => c.id === previous);
    if (!found) break;
    before.unshift(found.name);
    previous = found.prerequisiteId;
  }
  const after: string[] = [];
  const queue = [page.course.id];
  for (const id of queue) {
    for (const next of all) {
      if (next.prerequisiteId !== id || seen.has(next.id)) continue;
      seen.add(next.id);
      queue.push(next.id);
      after.push(next.name);
    }
  }
  return {
    pathway: { before, after },
    classes: classes.map((c) => ({
      className: c.name,
      branchName: c.branch.name,
      startDate: c.startDate.toISOString().slice(0, 10),
    })),
    plans: plans.map((p) => ({ name: p.name, unit: p.unit, amount: p.amount })),
  };
}
