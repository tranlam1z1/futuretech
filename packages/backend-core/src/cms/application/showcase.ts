import { randomUUID } from 'node:crypto';
import type {
  BlockInput,
  BlockKind,
  CreateMediaInput,
  UpdateBlockInput,
} from '@futuretech/contracts';
import type { Prisma } from '@futuretech/database';
import { matchesSignature, uploadProblem } from '../../curriculum/domain/files.js';
import type { Storage } from '../../curriculum/application/storage.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { consentedIds, requireConsent } from '../../people/application/consents.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);

export async function createMedia(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  input: CreateMediaInput,
) {
  const scope = requireScope(actor, 'cms:author');
  const problem = uploadProblem(input.mimeType, input.size);
  if (problem) throw invalid(problem);
  // Q07: only children whose parents agreed may be shown on the public site.
  await requireConsent(ctx.prisma, input.studentIds, scope);
  const key = `media/${randomUUID()}`;
  const row = await ctx.prisma.mediaAsset.create({
    data: { ...input, key, uploadedBy: actor.userId },
  });
  // Uploaded to a temporary key; `completeMedia` copies it where no upload URL can write.
  return {
    id: row.id,
    uploadUrl: await storage.uploadUrl(`${key}.upload`, input.mimeType, input.size),
  };
}

export async function completeMedia(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:author');
  const row = await ctx.prisma.mediaAsset.findUnique({ where: { id } });
  if (!row) throw notFound();
  if (row.ready) return;
  const copy = await storage.adopt(`${row.key}.upload`, row.key, row.mimeType);
  if (!copy) throw invalid('Chưa nhận được tệp');
  if (copy.size !== row.size || !matchesSignature(row.mimeType, copy.head)) {
    await storage.remove(row.key);
    throw invalid('Nội dung tệp không đúng loại đã khai');
  }
  await storage.remove(`${row.key}.upload`);
  // A parent may have withdrawn consent between the upload request and now.
  const yes = await consentedIds(ctx.prisma, row.studentIds);
  const withdrawn = row.withdrawn || row.studentIds.some((s) => !yes.has(s));
  await ctx.prisma.$transaction(async (tx) => {
    await tx.mediaAsset.update({ where: { id }, data: { ready: true, withdrawn } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.media_added',
      objectType: 'media_asset',
      objectId: id,
    });
  });
}

export async function listMedia(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'cms:read');
  const rows = await ctx.prisma.mediaAsset.findMany({
    where: { ready: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      fileName: r.fileName,
      mimeType: r.mimeType,
      size: r.size,
      alt: r.alt,
      folder: r.folder,
      withdrawn: r.withdrawn,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** A short-lived link to the file. Public only while a visible block uses it; staff always. */
export async function mediaLink(ctx: IdentityContext, storage: Storage, id: string, actor?: Actor) {
  const row = await ctx.prisma.mediaAsset.findFirst({
    where: {
      id,
      ready: true,
      ...(actor ? {} : { withdrawn: false, blocks: { some: visibleNow() } }),
    },
  });
  if (actor) requireScope(actor, 'cms:read');
  if (!row) throw notFound();
  return storage.downloadUrl({ key: row.key, fileName: row.fileName, mimeType: row.mimeType });
}

function visibleNow(): Prisma.SiteBlockWhereInput {
  const now = new Date();
  return {
    published: true,
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    ],
  };
}

const include = { media: true } as const;
type Row = Prisma.SiteBlockGetPayload<{ include: { media: true } }>;

const view = (row: Row) => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  body: row.body,
  link: row.link,
  path: row.path,
  trigger: row.trigger,
  mediaId: row.mediaId,
  mediaType: row.media?.mimeType ?? null,
  mediaAlt: row.media?.alt ?? null,
  mediaFolder: row.media?.folder ?? null,
  sort: row.sort,
  published: row.published,
  startsAt: row.startsAt?.toISOString() ?? null,
  endsAt: row.endsAt?.toISOString() ?? null,
  version: row.version,
});

export async function listPublicBlocks(ctx: IdentityContext, kind?: BlockKind) {
  const rows = await ctx.prisma.siteBlock.findMany({
    where: {
      ...visibleNow(),
      ...(kind ? { kind } : {}),
      // Q07: a photo whose child's parents withdrew consent leaves the site with its block.
      OR: [{ mediaId: null }, { media: { withdrawn: false } }],
    },
    include,
    orderBy: [{ sort: 'asc' }, { createdAt: 'desc' }],
    take: 200,
  });
  return { items: rows.map(view) };
}

export async function listBlocks(ctx: IdentityContext, actor: Actor, kind?: BlockKind) {
  requireScope(actor, 'cms:read');
  const rows = await ctx.prisma.siteBlock.findMany({
    where: kind ? { kind } : {},
    include,
    orderBy: [{ kind: 'asc' }, { sort: 'asc' }, { createdAt: 'desc' }],
    take: 500,
  });
  return { items: rows.map(view) };
}

async function data(ctx: IdentityContext, actor: Actor, input: BlockInput) {
  // Anything visitors can see needs the publish permission, not only the writing one.
  if (input.published) requireScope(actor, 'cms:publish');
  if (input.startsAt && input.endsAt && input.endsAt <= input.startsAt) {
    throw invalid('Thời điểm kết thúc phải sau thời điểm bắt đầu');
  }
  if (input.mediaId) {
    const media = await ctx.prisma.mediaAsset.findFirst({
      where: { id: input.mediaId, ready: true },
    });
    if (!media) throw invalid('Tệp media không tồn tại');
  }
  return {
    kind: input.kind,
    title: input.title,
    body: input.body,
    link: input.link,
    path: input.path,
    trigger: input.trigger,
    mediaId: input.mediaId,
    sort: input.sort,
    published: input.published,
    startsAt: input.startsAt ? new Date(input.startsAt) : null,
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
  };
}

export async function createBlock(
  ctx: IdentityContext,
  actor: Actor,
  input: BlockInput,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:author');
  const values = await data(ctx, actor, input);
  return ctx.prisma.$transaction(async (tx) => {
    const row = await tx.siteBlock.create({
      data: { ...values, createdBy: actor.userId },
      include,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.block_created',
      objectType: 'site_block',
      objectId: row.id,
      data: { kind: row.kind, published: row.published },
    });
    return view(row);
  });
}

export async function updateBlock(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: UpdateBlockInput,
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:author');
  const current = await ctx.prisma.siteBlock.findUnique({ where: { id } });
  if (!current) throw notFound();
  // Editing something already on the site is publishing too.
  if (current.published) requireScope(actor, 'cms:publish');
  const values = await data(ctx, actor, input);
  return ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.siteBlock.updateMany({
      where: { id, version: input.version },
      data: { ...values, version: { increment: 1 } },
    });
    if (count === 0) {
      throw new DomainError(
        'conflict',
        'STALE_VERSION',
        'Dữ liệu đã được người khác sửa. Vui lòng tải lại.',
      );
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.block_updated',
      objectType: 'site_block',
      objectId: id,
      data: { published: input.published },
    });
    return view(await tx.siteBlock.findUniqueOrThrow({ where: { id }, include }));
  });
}

/** Repeat sign-ups are silent: the answer never says whether an address is already known. */
export async function subscribe(ctx: IdentityContext, email: string) {
  await ctx.prisma.subscriber.upsert({
    where: { email },
    create: { email, consentAt: new Date() },
    update: {},
  });
}

export async function listSubscribers(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'cms:publish');
  const rows = await ctx.prisma.subscriber.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5000,
  });
  return { items: rows.map((r) => ({ email: r.email, createdAt: r.createdAt.toISOString() })) };
}

const masked = (name: string) => {
  const parts = name.trim().split(/\s+/);
  const given = parts.pop() ?? '';
  return [...parts.map((p) => `${p[0]}.`), given].join(' ');
};

export async function checkCertificate(ctx: IdentityContext, code: string) {
  const row = await ctx.prisma.certificate.findUnique({
    where: { code: code.trim().toUpperCase() },
    include: {
      enrollment: { include: { student: true, class: { include: { course: true } } } },
    },
  });
  if (!row) throw new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy chứng chỉ');
  return {
    code: row.code,
    valid: !row.revokedAt,
    studentName: masked(row.enrollment.student.name),
    courseName: row.enrollment.class.course.name,
    issuedAt: row.issuedAt.toISOString(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
  };
}
