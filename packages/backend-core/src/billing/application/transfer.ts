import type { Db } from '../../identity/application/context.js';
import { netPaid } from './access.js';

/**
 * When a child changes branch, what is still owed follows: unpaid instalments and their
 * contracts. Money already received keeps the branch that took it.
 */
export async function moveOpenDebt(db: Db, studentId: string, branchId: string): Promise<number> {
  // Same lock as taking money, so a receipt cannot land in between.
  await db.$queryRaw`SELECT id FROM contracts WHERE student_id = ${studentId}::uuid FOR UPDATE`;
  const contracts = await db.contract.findMany({
    where: { studentId, status: { not: 'CANCELLED' } },
    include: { receivables: { select: { id: true, amount: true } } },
  });
  const paid = await netPaid(
    db,
    contracts.flatMap((c) => c.receivables.map((r) => r.id)),
  );
  let moved = 0;
  for (const contract of contracts) {
    const open = contract.receivables.filter((r) => (paid.get(r.id) ?? 0) < r.amount);
    // A draft has no instalments yet but is still in force.
    if (open.length === 0 && contract.status !== 'DRAFT') continue;
    await db.contract.update({ where: { id: contract.id }, data: { branchId } });
    await db.receivable.updateMany({
      where: { id: { in: open.map((r) => r.id) } },
      data: { branchId },
    });
    moved += 1;
  }
  return moved;
}
