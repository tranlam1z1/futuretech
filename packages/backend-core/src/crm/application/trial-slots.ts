import type { TrialSlotInput } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);

const teacherNames = async (ctx: IdentityContext, ids: (string | null)[]) => {
  const rows = await ctx.prisma.user.findMany({
    where: { id: { in: ids.filter((id): id is string => id !== null) } },
    select: { id: true, name: true },
  });
  return (id: string | null) => rows.find((r) => r.id === id)?.name ?? null;
};

/** Accounts that may teach at one of these branches. */
const teachersOf = (ctx: IdentityContext, branchId?: { in: string[] }) =>
  ctx.prisma.roleGrant.findMany({
    where: { role: 'TEACHER', branchId: branchId ?? { not: null }, user: { disabledAt: null } },
    select: { branchId: true, user: { select: { id: true, name: true } } },
    orderBy: { user: { name: 'asc' } },
  });

const upcoming = () => ({ startsAt: { gt: new Date() } });

export async function publicTrialSlots(ctx: IdentityContext) {
  const [slots, branches] = await Promise.all([
    ctx.prisma.trialSlot.findMany({
      where: { active: true, ...upcoming() },
      orderBy: { startsAt: 'asc' },
      take: 100,
    }),
    ctx.prisma.branch.findMany({ where: { active: true }, select: { id: true, code: true } }),
  ]);
  const booked = await ctx.prisma.lead.groupBy({
    by: ['trialSlotId'],
    where: { trialSlotId: { in: slots.map((s) => s.id) }, mergedIntoId: null },
    _count: true,
  });
  const teacherName = await teacherNames(
    ctx,
    slots.map((s) => s.teacherId),
  );
  return {
    items: slots.flatMap((s) => {
      const branch = branches.find((b) => b.id === s.branchId);
      const taken = booked.find((b) => b.trialSlotId === s.id)?._count ?? 0;
      return branch && taken < s.capacity
        ? [
            {
              id: s.id,
              branchCode: branch.code,
              startsAt: s.startsAt.toISOString(),
              title: s.title,
              teacherName: teacherName(s.teacherId),
            },
          ]
        : [];
    }),
  };
}

/** Inside the sign-up transaction: the lock keeps two families from taking the last seat. */
export async function holdTrialSlot(tx: Db, slotId: string, branchId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slotId}))`;
  const slot = await tx.trialSlot.findFirst({
    where: { id: slotId, branchId, active: true, ...upcoming() },
  });
  if (!slot) throw invalid('Khung giờ học thử không còn mở');
  const taken = await tx.lead.count({ where: { trialSlotId: slotId, mergedIntoId: null } });
  if (taken >= slot.capacity) throw invalid('Khung giờ học thử đã đủ chỗ, vui lòng chọn giờ khác');
}

export async function listTrialSlots(ctx: IdentityContext, actor: Actor) {
  const scope = requireScope(actor, 'leads:assign');
  const slots = await ctx.prisma.trialSlot.findMany({
    where: {
      ...(scope === 'all' ? {} : { branchId: { in: scope } }),
      // Yesterday's stays listed so attendance can be followed up.
      startsAt: { gt: new Date(Date.now() - 24 * 3600_000) },
    },
    orderBy: { startsAt: 'asc' },
    take: 200,
  });
  const [branches, leads] = await Promise.all([
    ctx.prisma.branch.findMany({
      where: { id: { in: slots.map((s) => s.branchId) } },
      select: { id: true, name: true },
    }),
    ctx.prisma.lead.findMany({
      where: { trialSlotId: { in: slots.map((s) => s.id) }, mergedIntoId: null },
      select: { id: true, parentName: true, trialSlotId: true },
    }),
  ]);
  const [teacherName, teachers] = await Promise.all([
    teacherNames(
      ctx,
      slots.map((s) => s.teacherId),
    ),
    teachersOf(ctx, scope === 'all' ? undefined : { in: scope }),
  ]);
  return {
    teachers: teachers.map((g) => ({ id: g.user.id, name: g.user.name, branchId: g.branchId! })),
    items: slots.map((s) => ({
      id: s.id,
      branchName: branches.find((b) => b.id === s.branchId)?.name ?? '—',
      startsAt: s.startsAt.toISOString(),
      title: s.title,
      teacherName: teacherName(s.teacherId),
      capacity: s.capacity,
      active: s.active,
      leads: leads
        .filter((l) => l.trialSlotId === s.id)
        .map((l) => ({ id: l.id, parentName: l.parentName })),
    })),
  };
}

function requireBranch(actor: Actor, branchId: string) {
  const scope = requireScope(actor, 'leads:assign');
  if (scope !== 'all' && !scope.includes(branchId)) throw notFound();
}

export async function createTrialSlot(
  ctx: IdentityContext,
  actor: Actor,
  input: TrialSlotInput,
  meta: RequestMeta,
) {
  requireBranch(actor, input.branchId);
  const startsAt = new Date(input.startsAt);
  if (startsAt <= new Date()) throw invalid('Giờ học thử phải ở tương lai');
  if (!(await ctx.prisma.branch.findFirst({ where: { id: input.branchId, active: true } }))) {
    throw notFound();
  }
  if (input.teacherId) {
    const teachers = await teachersOf(ctx, { in: [input.branchId] });
    if (!teachers.some((g) => g.user.id === input.teacherId)) {
      throw invalid('Giáo viên không thuộc cơ sở này hoặc đã ngừng');
    }
  }
  await ctx.prisma.$transaction(async (tx) => {
    const row = await tx.trialSlot.create({ data: { ...input, startsAt } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.trial_slot_created',
      objectType: 'trial_slot',
      objectId: row.id,
      branchId: input.branchId,
    });
  });
  return listTrialSlots(ctx, actor);
}

export async function setTrialSlotActive(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  active: boolean,
  meta: RequestMeta,
) {
  const slot = await ctx.prisma.trialSlot.findUnique({ where: { id } });
  if (!slot) throw notFound();
  requireBranch(actor, slot.branchId);
  await ctx.prisma.$transaction(async (tx) => {
    await tx.trialSlot.update({ where: { id }, data: { active } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.trial_slot_updated',
      objectType: 'trial_slot',
      objectId: id,
      branchId: slot.branchId,
      data: { active },
    });
  });
  return listTrialSlots(ctx, actor);
}
