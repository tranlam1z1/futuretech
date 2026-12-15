import { randomUUID } from 'node:crypto';
import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { matchesSignature, uploadProblem } from '../domain/files.js';
import { conflict, courseScope, findCourse, invalid, manages, notFound } from './access.js';
import type { Storage } from './storage.js';

const uploadKey = (id: string) => `uploads/${id}`;
const fileKey = (id: string) => `files/${id}`;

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

export async function requestUpload(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  courseId: string,
  input: { fileName: string; mimeType: string; size: number },
): Promise<{ id: string; uploadUrl: string }> {
  await findCourse(ctx.prisma, actor, courseId);
  const problem = uploadProblem(input.mimeType, input.size);
  if (problem) throw invalid('INVALID_FILE', problem);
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
    where: { id, ownerId: actor.userId, course: courseScope(actor) },
  });
  if (!resource) throw notFound();
  if (resource.status === 'READY') return view(resource);

  const found = await storage.adopt(uploadKey(id), fileKey(id), resource.mimeType);
  if (!found) throw conflict('NOT_UPLOADED', 'Chưa nhận được tệp, hãy tải lên lại');
  if (found.size !== resource.size || !matchesSignature(resource.mimeType, found.head)) {
    await storage.remove(fileKey(id));
    await storage.remove(uploadKey(id));
    await ctx.prisma.resource.delete({ where: { id } });
    throw invalid('FILE_MISMATCH', 'Nội dung tệp không đúng với loại hoặc dung lượng đã khai');
  }
  const ready = await ctx.prisma.$transaction(async (tx) => {
    const updated = await tx.resource.update({
      where: { id },
      data: { status: 'READY', key: fileKey(id) },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'resource.uploaded',
      objectType: 'resource',
      objectId: id,
    });
    return updated;
  });
  await storage.remove(uploadKey(id));
  return view(ready);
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
