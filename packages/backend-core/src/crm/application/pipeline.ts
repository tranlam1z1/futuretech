import { recordAudit } from '../../identity/application/audit.js';
import { notifyUser } from '../../notifications/application/notify.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { moveProblem, type LostReason, type Stage } from '../domain/pipeline.js';
import { getLead } from './leads.js';
import { addEvent, assignableIds, conflict, findLead, guarded, invalid, stale } from './shared.js';

export async function moveLead(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { stage: Stage; lostReason?: LostReason; lostNote?: string; version: number },
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    const lead = await findLead(tx, actor, id, 'leads:work');
    if (lead.version !== input.version) throw stale();
    const problem = moveProblem(lead.stage, input.stage);
    if (problem) throw conflict('INVALID_MOVE', problem);
    if (input.stage === 'LOST' && !input.lostReason) {
      throw invalid('LOST_REASON_REQUIRED', 'Chọn lý do khi mất lead');
    }
    const lost = input.stage === 'LOST';
    await guarded(tx, id, input.version, {
      stage: input.stage,
      lostReason: lost ? input.lostReason : null,
      lostNote: lost ? (input.lostNote ?? null) : null,
    });
    if (lost || (lead.stage === 'TRIAL_BOOKED' && input.stage === 'CONTACTED')) {
      await tx.leadTrial.updateMany({
        where: { leadId: id, status: 'SCHEDULED' },
        data: { status: 'CANCELLED' },
      });
    }
    await addEvent(tx, id, 'STAGE', actor.userId, input.lostNote ?? null, {
      from: lead.stage,
      to: input.stage,
      lostReason: lost ? (input.lostReason ?? null) : null,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.stage_changed',
      objectType: 'lead',
      objectId: id,
      branchId: lead.branchId,
      data: { from: lead.stage, to: input.stage },
    });
  });
  return getLead(ctx, actor, id);
}

export async function assignLead(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { assigneeId: string | null; version: number },
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    const lead = await findLead(tx, actor, id, 'leads:assign');
    if (input.assigneeId && !(await assignableIds(tx, lead.branchId)).includes(input.assigneeId)) {
      throw invalid('INVALID_ASSIGNEE', 'Người nhận phải là nhân viên tuyển sinh của cơ sở này');
    }
    await guarded(tx, id, input.version, {
      assigneeId: input.assigneeId,
      assignedAt: input.assigneeId ? new Date() : null,
    });
    await addEvent(tx, id, 'ASSIGNED', actor.userId, null, {
      from: lead.assigneeId,
      to: input.assigneeId,
    });
    if (input.assigneeId && input.assigneeId !== actor.userId) {
      await notifyUser(tx, input.assigneeId, {
        title: 'Bạn được giao lead',
        body: `Lead #${lead.number} · ${lead.parentName}`,
        dedupeKey: `lead-assigned:${id}:${input.version}`,
      });
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.assigned',
      objectType: 'lead',
      objectId: id,
      branchId: lead.branchId,
    });
  });
  return getLead(ctx, actor, id);
}

export async function setTags(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { tags: string[]; version: number },
) {
  const tags = [...new Set(input.tags)];
  await ctx.prisma.$transaction(async (tx) => {
    await findLead(tx, actor, id, 'leads:work');
    await guarded(tx, id, input.version, { tags });
    await addEvent(tx, id, 'TAGS', actor.userId, null, { tags });
  });
  return getLead(ctx, actor, id);
}

export async function addNote(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { kind: 'NOTE' | 'CALL' | 'MESSAGE' | 'EMAIL'; body: string },
) {
  await findLead(ctx.prisma, actor, id, 'leads:work');
  const event = await addEvent(ctx.prisma, id, input.kind, actor.userId, input.body);
  return { id: event.id };
}

/** Folds a duplicate into the lead to keep. Nothing is deleted: the old record points at the new. */
export async function mergeLead(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  intoId: string,
  meta: RequestMeta,
) {
  requireScope(actor, 'leads:assign');
  if (id === intoId) throw invalid('INVALID_MERGE', 'Không thể gộp một lead vào chính nó');
  await ctx.prisma.$transaction(async (tx) => {
    // Lock in id order so two people merging the same pair cannot deadlock.
    await tx.$queryRaw`SELECT id FROM leads WHERE id IN (${id}::uuid, ${intoId}::uuid) ORDER BY id FOR UPDATE`;
    const from = await findLead(tx, actor, id, 'leads:assign');
    const into = await findLead(tx, actor, intoId, 'leads:assign');
    if (from.branchId !== into.branchId) throw invalid('INVALID_MERGE', 'Chỉ gộp lead cùng cơ sở');
    if (from.studentId || from.stage === 'ENROLLED')
      throw conflict('INVALID_MERGE', 'Lead đã nhập học không gộp được');
    const known = await tx.leadTrial.findMany({
      where: { leadId: into.id },
      select: { sessionId: true },
    });
    await tx.leadTrial.updateMany({
      where: { leadId: from.id, sessionId: { notIn: known.map((t) => t.sessionId) } },
      data: { leadId: into.id },
    });
    await tx.leadTask.updateMany({ where: { leadId: from.id }, data: { leadId: into.id } });
    await guarded(tx, into.id, into.version, {
      phone: into.phone ?? from.phone,
      email: into.email ?? from.email,
      childName: into.childName ?? from.childName,
      childBirthDate: into.childBirthDate ?? from.childBirthDate,
      program: into.program ?? from.program,
      tags: [...new Set([...into.tags, ...from.tags])],
    });
    await tx.lead.update({ where: { id: from.id }, data: { mergedIntoId: into.id } });
    await addEvent(tx, into.id, 'MERGED', actor.userId, null, {
      fromId: from.id,
      fromNumber: from.number,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.merged',
      objectType: 'lead',
      objectId: into.id,
      branchId: into.branchId,
    });
  });
  return getLead(ctx, actor, intoId);
}
