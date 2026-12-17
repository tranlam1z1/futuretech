import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { notifyUser } from '../../notifications/application/notify.js';
import {
  addEvent,
  assignableIds,
  findLead,
  invalid,
  leadCode,
  namesOf,
  notFound,
  requireBranch,
  stale,
} from './shared.js';

type Row = {
  id: string;
  leadId: string | null;
  assigneeId: string;
  title: string;
  dueAt: Date;
  doneAt: Date | null;
  version: number;
  lead: { number: number; parentName: string } | null;
};
const view = (t: Row, names: Map<string, string>) => ({
  id: t.id,
  leadId: t.leadId,
  leadCode: t.lead ? leadCode(t.lead.number) : null,
  parentName: t.lead?.parentName ?? null,
  assigneeId: t.assigneeId,
  assigneeName: names.get(t.assigneeId) ?? '',
  title: t.title,
  dueAt: t.dueAt.toISOString(),
  doneAt: t.doneAt?.toISOString() ?? null,
  version: t.version,
});

export async function createTask(
  ctx: IdentityContext,
  actor: Actor,
  input: { leadId?: string; branchId?: string; assigneeId: string; title: string; dueAt: string },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const lead = input.leadId ? await findLead(tx, actor, input.leadId, 'leads:work') : null;
    const branchId = lead?.branchId ?? input.branchId;
    if (!branchId) throw invalid('BRANCH_REQUIRED', 'Chọn cơ sở hoặc lead cho việc này');
    await requireBranch(tx, actor, 'leads:work', branchId);
    if (!(await assignableIds(tx, branchId)).includes(input.assigneeId)) {
      throw invalid('INVALID_ASSIGNEE', 'Người nhận phải là nhân viên tuyển sinh của cơ sở này');
    }
    const row = await tx.leadTask.create({
      data: {
        leadId: lead?.id ?? null,
        branchId,
        assigneeId: input.assigneeId,
        title: input.title,
        dueAt: new Date(input.dueAt),
        createdBy: actor.userId,
      },
      include: { lead: true },
    });
    if (row.assigneeId !== actor.userId) {
      await notifyUser(tx, row.assigneeId, {
        title: 'Bạn được giao việc mới',
        body: input.title,
        dedupeKey: `task-new:${row.id}`,
      });
    }
    if (lead) {
      await addEvent(tx, lead.id, 'TASK', actor.userId, input.title, {
        action: 'CREATED',
        assigneeId: input.assigneeId,
        dueAt: input.dueAt,
      });
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.task_created',
      objectType: 'lead_task',
      objectId: row.id,
      branchId,
    });
    return view(row, await namesOf(tx, [row.assigneeId]));
  });
}

export async function listTasks(
  ctx: IdentityContext,
  actor: Actor,
  query: { scope: 'mine' | 'branch'; done: '0' | '1' },
) {
  let where: object;
  if (query.scope === 'branch') {
    const scope = requireScope(actor, 'leads:assign');
    where = scope === 'all' ? {} : { branchId: { in: scope } };
  } else {
    const scope = requireScope(actor, 'leads:read');
    where = { assigneeId: actor.userId, ...(scope === 'all' ? {} : { branchId: { in: scope } }) };
  }
  const rows = await ctx.prisma.leadTask.findMany({
    where: { ...where, doneAt: query.done === '1' ? { not: null } : null },
    include: { lead: true },
    orderBy: query.done === '1' ? { doneAt: 'desc' } : { dueAt: 'asc' },
    take: 300,
  });
  const names = await namesOf(
    ctx.prisma,
    rows.map((r) => r.assigneeId),
  );
  return { items: rows.map((r) => view(r, names)) };
}

/** Only the person the task was given to finishes it. */
export async function setTaskDone(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { done: boolean; version: number },
) {
  const scope = requireScope(actor, 'leads:read');
  const task = await ctx.prisma.leadTask.findFirst({
    where: {
      id,
      assigneeId: actor.userId,
      ...(scope === 'all' ? {} : { branchId: { in: scope } }),
    },
  });
  if (!task) throw notFound();
  const { count } = await ctx.prisma.leadTask.updateMany({
    where: { id, version: input.version },
    data: { doneAt: input.done ? new Date() : null, version: { increment: 1 } },
  });
  if (count === 0) throw stale();
  const row = await ctx.prisma.leadTask.findUniqueOrThrow({
    where: { id },
    include: { lead: true },
  });
  return view(row, await namesOf(ctx.prisma, [row.assigneeId]));
}
