import { randomUUID } from 'node:crypto';
import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { matchesSignature, uploadProblem } from '../domain/files.js';
import {
  conflict,
  courseScope,
  findCourse,
  invalid,
  manages,
  notFound,
  writeScope,
} from './access.js';
import type { Storage } from './storage.js';

const uploadKey = (id: string) => `uploads/${id}`;
/** One key per attempt: a second completion cannot overwrite or delete an accepted file. */
const fileKey = (id: string) => `files/${id}/${randomUUID()}`;

const MAX_PENDING = 10;
const PENDING_LIFETIME_MS = 60 * 60_000;

/**
 * Who may read a file: reviewers everything; others their own uploads and whatever a
 * published version in an assigned course uses.
 */
export function readableResources(actor: Actor): Prisma.ResourceWhereInput {
  const inScope = { course: courseScope(actor) };
  if (manages(actor)) return inScope;
  return {
    ...inScope,
    OR: [{ ownerId: actor.userId }, { items: { some: { version: { status: 'PUBLISHED' } } } }],
  };
}

/** Unfinished uploads are dropped after an hour and capped, so storage cannot be filled quietly. */
async function limitPending(ctx: IdentityContext, storage: Storage, actor: Actor): Promise<void> {
  const mine = { ownerId: actor.userId, status: 'PENDING' as const };
  const old = await ctx.prisma.resource.findMany({
    where: { ...mine, createdAt: { lt: new Date(Date.now() - PENDING_LIFETIME_MS) } },
  });
  for (const resource of old) await storage.remove(resource.key);
  await ctx.prisma.resource.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
  if ((await ctx.prisma.resource.count({ where: mine })) >= MAX_PENDING) {
    throw conflict('TOO_MANY_UPLOADS', 'Có quá nhiều tệp đang tải dở, hãy thử lại sau');
  }
}

export async function requestUpload(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  courseId: string,
  input: { fileName: string; mimeType: string; size: number },
): Promise<{ id: string; uploadUrl: string }> {
  await findCourse(ctx.prisma, actor, courseId, writeScope(actor));
  const problem = uploadProblem(input.mimeType, input.size);
  if (problem) throw invalid('INVALID_FILE', problem);
  await limitPending(ctx, storage, actor);
  const id = randomUUID();
  await ctx.prisma.resource.create({
    data: { id, courseId, ownerId: actor.userId, key: uploadKey(id), ...input },
  });
  return { id, uploadUrl: await storage.uploadUrl(uploadKey(id), input.mimeType, input.size) };
}

const view = (r: {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  status: 'PENDING' | 'READY';
}) => ({ id: r.id, fileName: r.fileName, mimeType: r.mimeType, size: r.size, status: r.status });

/** Makes an upload readable only if it really is what was announced. */
export async function completeUpload(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  const resource = await ctx.prisma.resource.findFirst({
    where: { id, ownerId: actor.userId, course: writeScope(actor) },
  });
  if (!resource) throw notFound();
  if (resource.status === 'READY') return view(resource);

  const key = fileKey(id);
  const found = await storage.adopt(uploadKey(id), key, resource.mimeType);
  if (!found) {
    const current = await ctx.prisma.resource.findUnique({ where: { id } });
    if (current?.status === 'READY') return view(current);
    throw conflict('NOT_UPLOADED', 'Chưa nhận được tệp, hãy tải lên lại');
  }
  if (found.size !== resource.size || !matchesSignature(resource.mimeType, found.head)) {
    await storage.remove(key);
    const { count } = await ctx.prisma.resource.deleteMany({ where: { id, status: 'PENDING' } });
    if (count) await storage.remove(uploadKey(id));
    throw invalid('FILE_MISMATCH', 'Nội dung tệp không đúng với loại hoặc dung lượng đã khai');
  }
  const won = await ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.resource.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'READY', key },
    });
    if (count) {
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'resource.uploaded',
        objectType: 'resource',
        objectId: id,
      });
    }
    return count === 1;
  });
  await storage.remove(won ? uploadKey(id) : key);
  return view(await ctx.prisma.resource.findUniqueOrThrow({ where: { id } }));
}

export async function findReadableResource(db: Db, actor: Actor, id: string) {
  const resource = await db.resource.findFirst({
    where: { AND: [{ id }, readableResources(actor)] },
  });
  if (!resource) throw notFound();
  if (resource.status !== 'READY') throw conflict('NOT_READY', 'Tệp chưa được xác minh');
  return resource;
}

export async function downloadResource(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
): Promise<{ url: string }> {
  const resource = await findReadableResource(ctx.prisma, actor, id);
  return { url: await storage.downloadUrl(resource) };
}
