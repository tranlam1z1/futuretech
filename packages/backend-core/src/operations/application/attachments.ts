import { randomUUID } from 'node:crypto';
import type { AttachmentOwner, CreateAttachmentInput } from '@futuretech/contracts';
import type { Storage } from '../../curriculum/application/storage.js';
import { matchesSignature, uploadProblem } from '../../curriculum/domain/files.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { findStudent } from '../../people/application/students.js';
import { invalid, notFound, requireBranch } from './common.js';

/**
 * A file is exactly as private as its record. Children's files need the right to manage
 * the profile even to read them; money files follow the branch of the contract or receipt.
 */
async function checkOwner(
  ctx: IdentityContext,
  actor: Actor,
  owner: AttachmentOwner,
  ownerId: string,
  write: boolean,
) {
  if (owner === 'STUDENT') {
    await findStudent(ctx.prisma, actor, ownerId, 'students:manage');
    return;
  }
  if (owner === 'STAFF') {
    requireScope(actor, 'hr:manage');
    if (!(await ctx.prisma.user.findFirst({ where: { id: ownerId, kind: 'STAFF' } }))) {
      throw notFound();
    }
    return;
  }
  const where = { where: { id: ownerId }, select: { branchId: true } };
  const row =
    owner === 'CONTRACT'
      ? await ctx.prisma.contract.findUnique(where)
      : await ctx.prisma.payment.findUnique(where);
  if (!row) throw notFound();
  requireBranch(actor, write ? 'finance:manage' : 'finance:read', row.branchId);
}

export async function listRecordFiles(
  ctx: IdentityContext,
  actor: Actor,
  owner: AttachmentOwner,
  ownerId: string,
) {
  await checkOwner(ctx, actor, owner, ownerId, false);
  const rows = await ctx.prisma.fileAttachment.findMany({
    where: { owner, ownerId, ready: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      fileName: r.fileName,
      size: r.size,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function createRecordFile(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  owner: AttachmentOwner,
  ownerId: string,
  input: CreateAttachmentInput,
) {
  await checkOwner(ctx, actor, owner, ownerId, true);
  const problem = uploadProblem(input.mimeType, input.size);
  if (problem) throw invalid(problem);
  const key = `records/${randomUUID()}`;
  const row = await ctx.prisma.fileAttachment.create({
    data: { ...input, owner, ownerId, key, uploadedBy: actor.userId },
  });
  return {
    id: row.id,
    uploadUrl: await storage.uploadUrl(`${key}.upload`, input.mimeType, input.size),
  };
}

async function fileOf(ctx: IdentityContext, actor: Actor, id: string, write: boolean) {
  const row = await ctx.prisma.fileAttachment.findUnique({ where: { id } });
  if (!row) throw notFound();
  await checkOwner(ctx, actor, row.owner, row.ownerId, write);
  return row;
}

export async function completeRecordFile(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  const row = await fileOf(ctx, actor, id, true);
  if (row.ready) return;
  const copy = await storage.adopt(`${row.key}.upload`, row.key, row.mimeType);
  if (!copy) throw invalid('Chưa nhận được tệp');
  if (copy.size !== row.size || !matchesSignature(row.mimeType, copy.head)) {
    await storage.remove(row.key);
    throw invalid('Nội dung tệp không đúng loại đã khai');
  }
  await storage.remove(`${row.key}.upload`);
  await ctx.prisma.$transaction(async (tx) => {
    await tx.fileAttachment.update({ where: { id }, data: { ready: true } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'files.added',
      objectType: row.owner.toLowerCase(),
      objectId: row.ownerId,
    });
  });
}

export async function recordFileLink(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
) {
  const row = await fileOf(ctx, actor, id, false);
  if (!row.ready) throw notFound();
  return { url: await storage.downloadUrl(row) };
}
