import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { actionMoveProblem } from '../domain/pipeline.js';
import {
  addEvent,
  conflict,
  findLead,
  guarded,
  invalid,
  leadCode,
  leadScope,
  mayIn,
  notFound,
  stale,
} from './shared.js';

const view = (
  t: {
    id: string;
    leadId: string;
    sessionId: string;
    status: 'SCHEDULED' | 'ATTENDED' | 'NO_SHOW' | 'CANCELLED';
    result: string | null;
    version: number;
    session: { startsAt: Date; endsAt: Date; class: { name: string } };
  },
  lead: { number: number; parentName: string },
) => ({
  id: t.id,
  leadId: t.leadId,
  leadCode: leadCode(lead.number),
  parentName: lead.parentName,
  sessionId: t.sessionId,
  className: t.session.class.name,
  startsAt: t.session.startsAt.toISOString(),
  endsAt: t.session.endsAt.toISOString(),
  status: t.status,
  result: t.result,
  version: t.version,
});
const include = { session: { include: { class: true } } } as const;

export async function bookTrial(
  ctx: IdentityContext,
  actor: Actor,
  leadId: string,
  sessionId: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM leads WHERE id = ${leadId}::uuid FOR UPDATE`;
    const lead = await findLead(tx, actor, leadId, 'leads:work');
    const session = await tx.classSession.findUnique({
      where: { id: sessionId },
      include: { class: true },
    });
    if (!session || session.class.branchId !== lead.branchId) {
      throw invalid('TRIAL_SESSION', 'Chọn buổi học của cơ sở này');
    }
    if (session.status === 'CANCELLED' || session.startsAt.getTime() <= Date.now()) {
      throw conflict('SESSION_OVER', 'Buổi học đã bắt đầu, đã hủy hoặc đã kết thúc');
    }
    const problem = actionMoveProblem(lead.stage, 'TRIAL_BOOKED');
    if (problem) throw conflict('INVALID_MOVE', problem);
    const exists = await tx.leadTrial.findUnique({
      where: { leadId_sessionId: { leadId, sessionId } },
    });
    if (exists) throw conflict('TRIAL_EXISTS', 'Đã đặt lịch học thử buổi này');
    const trial = await tx.leadTrial.create({ data: { leadId, sessionId }, include });
    await guarded(tx, leadId, lead.version, { stage: 'TRIAL_BOOKED' });
    await addEvent(tx, leadId, 'TRIAL', actor.userId, null, {
      action: 'BOOKED',
      sessionId,
      stage: 'TRIAL_BOOKED',
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.trial_booked',
      objectType: 'lead',
      objectId: leadId,
      branchId: lead.branchId,
    });
    return view(trial, lead);
  });
}

/** Attendance of a trial and what the visit showed. It never touches class attendance. */
export async function recordTrial(
  ctx: IdentityContext,
  actor: Actor,
  trialId: string,
  input: { status: 'ATTENDED' | 'NO_SHOW' | 'CANCELLED'; result?: string; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const found = await tx.leadTrial.findUnique({ where: { id: trialId } });
    if (!found) throw notFound();
    await tx.$queryRaw`SELECT id FROM leads WHERE id = ${found.leadId}::uuid FOR UPDATE`;
    const lead = await findLead(tx, actor, found.leadId, 'leads:work');
    const { count } = await tx.leadTrial.updateMany({
      where: { id: trialId, version: input.version, status: 'SCHEDULED' },
      data: {
        status: input.status,
        result: input.result ?? null,
        recordedBy: actor.userId,
        version: { increment: 1 },
      },
    });
    if (count === 0) {
      if (found.version !== input.version) throw stale();
      throw conflict('TRIAL_CLOSED', 'Buổi học thử này đã được ghi nhận');
    }
    const others = await tx.leadTrial.count({
      where: { leadId: lead.id, status: 'SCHEDULED', id: { not: trialId } },
    });
    const next = input.status === 'ATTENDED' ? 'TRIALED' : others === 0 ? 'CONTACTED' : lead.stage;
    const moves = lead.stage === 'TRIAL_BOOKED' && next !== lead.stage;
    if (moves) await guarded(tx, lead.id, lead.version, { stage: next });
    await addEvent(tx, lead.id, 'TRIAL', actor.userId, input.result ?? null, {
      action: input.status,
      sessionId: found.sessionId,
      stage: moves ? next : lead.stage,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.trial_recorded',
      objectType: 'lead',
      objectId: lead.id,
      branchId: lead.branchId,
      data: { status: input.status },
    });
    const row = await tx.leadTrial.findUniqueOrThrow({ where: { id: trialId }, include });
    return view(row, lead);
  });
}

export async function listTrials(
  ctx: IdentityContext,
  actor: Actor,
  query: { from?: string; to?: string; branchId?: string },
) {
  const from = query.from ? new Date(query.from) : new Date(Date.now() - 24 * 3600_000);
  const rows = await ctx.prisma.leadTrial.findMany({
    where: {
      lead: {
        AND: [
          leadScope(actor, 'leads:read'),
          ...(query.branchId ? [{ branchId: query.branchId }] : []),
        ],
      },
      session: { startsAt: { gte: from, ...(query.to ? { lte: new Date(query.to) } : {}) } },
    },
    include: { ...include, lead: true },
    orderBy: { session: { startsAt: 'asc' } },
    take: 300,
  });
  return { items: rows.map((r) => view(r, r.lead)) };
}

/** Sessions an officer may offer for a trial: the branch's coming ones, not cancelled. */
export async function listTrialSessions(ctx: IdentityContext, actor: Actor, branchId: string) {
  if (!mayIn(actor, 'leads:work', branchId)) return { items: [] };
  const rows = await ctx.prisma.classSession.findMany({
    where: {
      class: { branchId, active: true },
      status: { in: ['PLANNED', 'CONFIRMED'] },
      startsAt: { gt: new Date(), lt: new Date(Date.now() + 30 * 24 * 3600_000) },
    },
    include: { class: { include: { course: true } } },
    orderBy: { startsAt: 'asc' },
    take: 100,
  });
  return {
    items: rows.map((s) => ({
      id: s.id,
      className: s.class.name,
      courseName: s.class.course.name,
      number: s.number,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
    })),
  };
}
