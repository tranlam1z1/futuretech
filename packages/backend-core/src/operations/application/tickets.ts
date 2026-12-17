import type { CreateTicketInput, TicketStatus, UpdateTicketInput } from '@futuretech/contracts';
import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { branchScope } from '../../identity/domain/access.js';
import { inScope, invalid, notFound, requireBranch, stale } from './common.js';

const include = { notes: { orderBy: { createdAt: 'asc' as const } } };
type Row = Prisma.TicketGetPayload<{ include: { notes: true } }>;

async function views(ctx: IdentityContext, rows: Row[]) {
  const userIds = rows.flatMap((r) => [r.assigneeId, ...r.notes.map((n) => n.authorId)]);
  const [users, students] = await Promise.all([
    ctx.prisma.user.findMany({
      where: { id: { in: userIds.filter((id): id is string => !!id) } },
      select: { id: true, name: true },
    }),
    ctx.prisma.student.findMany({
      where: { id: { in: rows.flatMap((r) => (r.studentId ? [r.studentId] : [])) } },
      select: { id: true, name: true },
    }),
  ]);
  const nameOf = (list: { id: string; name: string }[], id: string | null) =>
    list.find((x) => x.id === id)?.name ?? null;
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    branchId: r.branchId,
    studentName: nameOf(students, r.studentId),
    subject: r.subject,
    body: r.body,
    status: r.status,
    urgent: r.urgent,
    dueDate: r.dueDate?.toISOString().slice(0, 10) ?? null,
    assigneeId: r.assigneeId,
    assigneeName: nameOf(users, r.assigneeId),
    version: r.version,
    createdAt: r.createdAt.toISOString(),
    notes: r.notes.map((n) => ({
      id: n.id,
      authorName: nameOf(users, n.authorId) ?? '—',
      body: n.body,
      createdAt: n.createdAt.toISOString(),
    })),
  }));
}

async function load(ctx: IdentityContext, actor: Actor, id: string) {
  const row = await ctx.prisma.ticket.findUnique({ where: { id }, include });
  if (!row) throw notFound();
  requireBranch(actor, 'support:work', row.branchId);
  return row;
}

export async function listTickets(ctx: IdentityContext, actor: Actor, status?: TicketStatus) {
  const rows = await ctx.prisma.ticket.findMany({
    where: { ...inScope(actor, 'support:work'), ...(status ? { status } : {}) },
    include,
    orderBy: [{ urgent: 'desc' }, { createdAt: 'desc' }],
    take: 100,
  });
  return { items: await views(ctx, rows) };
}

/** 48 hours to answer until staff set another date (D-SLA default). `dueDate` is a day. */
const defaultDue = () => new Date(new Date(Date.now() + 48 * 3600_000).toISOString().slice(0, 10));

export async function createTicket(
  ctx: IdentityContext,
  actor: Actor,
  input: CreateTicketInput,
  meta: RequestMeta,
) {
  requireBranch(actor, 'support:work', input.branchId);
  if (!(await ctx.prisma.branch.findUnique({ where: { id: input.branchId } }))) throw notFound();
  if (input.studentId) {
    const student = await ctx.prisma.student.findFirst({
      where: { id: input.studentId, branchId: input.branchId },
    });
    if (!student) throw invalid('Học viên không thuộc cơ sở này');
  }
  return ctx.prisma.$transaction(async (tx) => {
    const row = await tx.ticket.create({
      data: { ...input, dueDate: defaultDue(), createdBy: actor.userId },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'support.ticket_created',
      objectType: 'ticket',
      objectId: row.id,
    });
    return { id: row.id };
  });
}

export async function updateTicket(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: UpdateTicketInput,
  meta: RequestMeta,
) {
  const row = await load(ctx, actor, id);
  if (input.assigneeId && input.assigneeId !== row.assigneeId) {
    const grants = await ctx.prisma.roleGrant.findMany({
      where: { userId: input.assigneeId, user: { disabledAt: null } },
    });
    const scope = branchScope(grants, 'support:work');
    if (scope === null || (scope !== 'all' && !scope.includes(row.branchId))) {
      throw invalid('Người được giao không xử lý được khiếu nại của cơ sở này');
    }
  }
  await ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.ticket.updateMany({
      where: { id, version: input.version },
      data: {
        status: input.status,
        urgent: input.urgent,
        assigneeId: input.assigneeId,
        dueDate:
          input.dueDate === undefined
            ? undefined
            : input.dueDate && new Date(`${input.dueDate}T00:00:00Z`),
        version: { increment: 1 },
      },
    });
    if (count === 0) throw stale();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'support.ticket_updated',
      objectType: 'ticket',
      objectId: id,
      data: { status: input.status },
    });
  });
  return (await views(ctx, [await load(ctx, actor, id)]))[0]!;
}

export async function addTicketNote(ctx: IdentityContext, actor: Actor, id: string, body: string) {
  await load(ctx, actor, id);
  await ctx.prisma.ticketNote.create({ data: { ticketId: id, authorId: actor.userId, body } });
  return (await views(ctx, [await load(ctx, actor, id)]))[0]!;
}
