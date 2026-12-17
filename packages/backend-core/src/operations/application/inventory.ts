import type {
  EquipmentCheckInput,
  EquipmentInput,
  LoanInput,
  UpdateEquipmentInput,
} from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import {
  asDate,
  conflict,
  inScope,
  invalid,
  isoDay,
  notFound,
  requireBranch,
  stale,
} from './common.js';

export async function listEquipment(ctx: IdentityContext, actor: Actor) {
  const rows = await ctx.prisma.equipment.findMany({
    where: inScope(actor, 'inventory:manage'),
    include: {
      loans: { where: { returnedAt: null }, orderBy: { outAt: 'asc' } },
      checks: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: [{ name: 'asc' }, { code: 'asc' }],
    take: 500,
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      branchId: r.branchId,
      code: r.code,
      name: r.name,
      quantity: r.quantity,
      available: r.quantity - r.loans.reduce((sum, l) => sum + l.quantity, 0),
      active: r.active,
      version: r.version,
      checks: r.checks.map((c) => ({
        id: c.id,
        kind: c.kind,
        counted: c.counted,
        expected: c.expected,
        note: c.note,
        createdAt: c.createdAt.toISOString(),
      })),
      loans: r.loans.map((l) => ({
        id: l.id,
        borrower: l.borrower,
        quantity: l.quantity,
        outAt: l.outAt.toISOString(),
        dueDate: l.dueDate ? isoDay(l.dueDate) : null,
        note: l.note,
      })),
    })),
  };
}

export async function createEquipment(
  ctx: IdentityContext,
  actor: Actor,
  input: EquipmentInput,
  meta: RequestMeta,
) {
  requireBranch(actor, 'inventory:manage', input.branchId);
  if (!(await ctx.prisma.branch.findUnique({ where: { id: input.branchId } }))) throw notFound();
  await ctx.prisma.$transaction(async (tx) => {
    const row = await tx.equipment.create({ data: input }).catch((error: { code?: string }) => {
      if (error.code === 'P2002') throw conflict('CODE_TAKEN', 'Mã thiết bị đã có ở cơ sở này');
      throw error;
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'inventory.equipment_created',
      objectType: 'equipment',
      objectId: row.id,
    });
  });
  return listEquipment(ctx, actor);
}

export async function updateEquipment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  { version, ...input }: UpdateEquipmentInput,
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    // Locked so a loan cannot slip in between counting and lowering the quantity.
    await tx.$queryRaw`SELECT id FROM equipment WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.equipment.findUnique({
      where: { id },
      include: { loans: { where: { returnedAt: null } } },
    });
    if (!row) throw notFound();
    requireBranch(actor, 'inventory:manage', row.branchId);
    if (row.version !== version) throw stale();
    const out = row.loans.reduce((sum, l) => sum + l.quantity, 0);
    if (input.quantity < out) throw invalid(`Đang cho mượn ${out}, không giảm thấp hơn được`);
    await tx.equipment.update({ where: { id }, data: { ...input, version: { increment: 1 } } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'inventory.equipment_updated',
      objectType: 'equipment',
      objectId: id,
      data: { quantity: input.quantity },
    });
  });
  return listEquipment(ctx, actor);
}

export async function lendEquipment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: LoanInput,
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM equipment WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.equipment.findUnique({
      where: { id },
      include: { loans: { where: { returnedAt: null } } },
    });
    if (!row) throw notFound();
    requireBranch(actor, 'inventory:manage', row.branchId);
    const available = row.quantity - row.loans.reduce((sum, l) => sum + l.quantity, 0);
    if (!row.active || input.quantity > available) {
      throw conflict('NOT_AVAILABLE', `Chỉ còn ${Math.max(available, 0)} để cho mượn`);
    }
    await tx.equipmentLoan.create({
      data: {
        equipmentId: id,
        borrower: input.borrower,
        quantity: input.quantity,
        dueDate: input.dueDate ? asDate(input.dueDate) : null,
        note: input.note,
        createdBy: actor.userId,
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'inventory.lent',
      objectType: 'equipment',
      objectId: id,
      data: { quantity: input.quantity },
    });
  });
  return listEquipment(ctx, actor);
}

/** A count records what the shelf held against what the books expect there (total minus lent). */
export async function checkEquipment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: EquipmentCheckInput,
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM equipment WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.equipment.findUnique({
      where: { id },
      include: { loans: { where: { returnedAt: null } } },
    });
    if (!row) throw notFound();
    requireBranch(actor, 'inventory:manage', row.branchId);
    const counting = input.kind === 'COUNT';
    await tx.equipmentCheck.create({
      data: {
        equipmentId: id,
        kind: input.kind,
        counted: counting ? input.counted : null,
        expected: counting ? row.quantity - row.loans.reduce((n, l) => n + l.quantity, 0) : null,
        note: input.note,
        createdBy: actor.userId,
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'inventory.checked',
      objectType: 'equipment',
      objectId: id,
      data: { kind: input.kind },
    });
  });
  return listEquipment(ctx, actor);
}

export async function returnLoan(
  ctx: IdentityContext,
  actor: Actor,
  loanId: string,
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    const loan = await tx.equipmentLoan.findUnique({
      where: { id: loanId },
      include: { equipment: true },
    });
    if (!loan) throw notFound();
    requireBranch(actor, 'inventory:manage', loan.equipment.branchId);
    const { count } = await tx.equipmentLoan.updateMany({
      where: { id: loanId, returnedAt: null },
      data: { returnedAt: new Date() },
    });
    if (count === 0) return;
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'inventory.returned',
      objectType: 'equipment',
      objectId: loan.equipmentId,
    });
  });
  return listEquipment(ctx, actor);
}
