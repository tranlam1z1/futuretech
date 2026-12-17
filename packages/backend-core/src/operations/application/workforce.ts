import type { StaffProfileInput, TimesheetInput } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { branchScope } from '../../identity/domain/access.js';
import { asDate, conflict, invalid, isoDay, notFound } from './common.js';

const isFamily = (role: string) => role === 'PARENT' || role === 'STUDENT';
const staffWhere = {
  kind: 'STAFF' as const,
  grants: { some: { role: { notIn: ['PARENT' as const, 'STUDENT' as const] } } },
};

const requireStaff = (actor: Actor) => {
  if (!actor.grants.some((g) => !isFamily(g.role))) throw notFound();
};
const manages = (actor: Actor) => branchScope(actor.grants, 'hr:manage') !== null;

export async function listStaff(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'hr:manage');
  const users = await ctx.prisma.user.findMany({
    where: { ...staffWhere, disabledAt: null },
    select: { id: true, name: true, grants: { select: { role: true } } },
    orderBy: { name: 'asc' },
    take: 500,
  });
  const profiles = await ctx.prisma.staffProfile.findMany({
    where: { userId: { in: users.map((u) => u.id) } },
  });
  return {
    items: users.map((u) => {
      const p = profiles.find((x) => x.userId === u.id);
      return {
        userId: u.id,
        name: u.name,
        roles: [...new Set(u.grants.map((g) => g.role))],
        profile: p
          ? {
              title: p.title,
              department: p.department,
              hiredOn: p.hiredOn ? isoDay(p.hiredOn) : null,
              note: p.note,
            }
          : null,
      };
    }),
  };
}

export async function saveStaffProfile(
  ctx: IdentityContext,
  actor: Actor,
  userId: string,
  input: StaffProfileInput,
  meta: RequestMeta,
) {
  requireScope(actor, 'hr:manage');
  if (!(await ctx.prisma.user.findFirst({ where: { id: userId, ...staffWhere } }))) {
    throw notFound();
  }
  const data = { ...input, hiredOn: input.hiredOn ? asDate(input.hiredOn) : null };
  await ctx.prisma.$transaction(async (tx) => {
    await tx.staffProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: { ...data, version: { increment: 1 } },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'hr.profile_saved',
      objectType: 'user',
      objectId: userId,
    });
  });
  return listStaff(ctx, actor);
}

const monthRange = (month: string) => {
  const from = asDate(`${month}-01`);
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + 1);
  return { gte: from, lt: to };
};

/** Own entries, or everyone's for HR. */
export async function listTimesheets(ctx: IdentityContext, actor: Actor, month: string) {
  requireStaff(actor);
  const rows = await ctx.prisma.timesheet.findMany({
    where: { workDate: monthRange(month), ...(manages(actor) ? {} : { userId: actor.userId }) },
    orderBy: [{ workDate: 'asc' }, { userId: 'asc' }],
    take: 5000,
  });
  const users = await ctx.prisma.user.findMany({
    where: { id: { in: rows.map((r) => r.userId) } },
    select: { id: true, name: true },
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      userName: users.find((u) => u.id === r.userId)?.name ?? '—',
      workDate: isoDay(r.workDate),
      minutes: r.minutes,
      note: r.note,
      approved: !!r.approvedAt,
    })),
  };
}

/** Records the actor's own day. An approved day is closed. */
export async function saveTimesheet(ctx: IdentityContext, actor: Actor, input: TimesheetInput) {
  requireStaff(actor);
  // Vietnam calendar day: a day that has not started there cannot have been worked.
  if (input.workDate > isoDay(new Date(Date.now() + 7 * 3600_000))) {
    throw invalid('Không chấm công cho ngày chưa tới');
  }
  const workDate = asDate(input.workDate);
  const key = { userId_workDate: { userId: actor.userId, workDate } };
  const current = await ctx.prisma.timesheet.findUnique({ where: key });
  if (current?.approvedAt) throw conflict('APPROVED', 'Ngày công đã duyệt, không sửa được');
  await ctx.prisma.timesheet.upsert({
    where: key,
    create: { userId: actor.userId, workDate, minutes: input.minutes, note: input.note },
    update: { minutes: input.minutes, note: input.note },
  });
}

export async function approveTimesheet(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  requireScope(actor, 'hr:manage');
  const row = await ctx.prisma.timesheet.findUnique({ where: { id } });
  if (!row) throw notFound();
  if (row.userId === actor.userId) throw conflict('OWN_ENTRY', 'Không tự duyệt công của mình');
  await ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.timesheet.updateMany({
      where: { id, approvedAt: null },
      data: { approvedAt: new Date(), approvedBy: actor.userId },
    });
    if (count === 0) return;
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'hr.timesheet_approved',
      objectType: 'timesheet',
      objectId: id,
    });
  });
}
