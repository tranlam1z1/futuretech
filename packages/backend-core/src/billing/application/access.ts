import { Prisma } from '@futuretech/database';
import { conflict, invalid, notFound } from '../../academic/application/access.js';
import type { Db } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import type { Permission } from '../../identity/domain/access.js';

export { conflict, invalid, notFound };

export type Scope = 'all' | string[];
export const reaches = (scope: Scope, branchId: string): boolean =>
  scope === 'all' || scope.includes(branchId);

/** Records of branches the actor may use with this permission; everything else is "not found". */
export const inScope = (scope: Scope): { in: string[] } | undefined =>
  scope === 'all' ? undefined : { in: scope };

export async function findContract(db: Db, actor: Actor, id: string, permission: Permission) {
  const scope = requireScope(actor, permission);
  const contract = await db.contract.findUnique({ where: { id } });
  if (!contract || !reaches(scope, contract.branchId)) throw notFound();
  return contract;
}

export async function findReceivable(db: Db, actor: Actor, id: string, permission: Permission) {
  const scope = requireScope(actor, permission);
  const row = await db.receivable.findUnique({ where: { id }, include: { contract: true } });
  if (!row || !reaches(scope, row.branchId)) throw notFound();
  return row;
}

export const lockContract = (db: Db, id: string) =>
  db.$queryRaw`SELECT id FROM contracts WHERE id = ${id}::uuid FOR UPDATE`;
/** Money is written under the contract's lock, so a cancel and a receipt cannot both succeed. */
export const lockContractOfReceivable = (db: Db, id: string) =>
  db.$queryRaw`SELECT c.id FROM receivables r JOIN contracts c ON c.id = r.contract_id
    WHERE r.id = ${id}::uuid FOR UPDATE OF c`;

/** Money in minus money out for each receivable. */
export async function netPaid(db: Db, receivableIds: string[]): Promise<Map<string, number>> {
  const rows = await db.payment.groupBy({
    by: ['receivableId', 'kind'],
    where: { receivableId: { in: receivableIds } },
    _sum: { amount: true },
  });
  const net = new Map<string, number>();
  for (const r of rows) {
    const sign = r.kind === 'PAYMENT' ? 1 : -1;
    net.set(r.receivableId, (net.get(r.receivableId) ?? 0) + sign * (r._sum.amount ?? 0));
  }
  return net;
}

/** SQL condition keeping the column to the given branches; `undefined` means every branch. */
export const inBranches = (column: Prisma.Sql, branches?: { in: string[] }): Prisma.Sql =>
  branches ? Prisma.sql`${column} = ANY(${branches.in}::uuid[])` : Prisma.sql`TRUE`;

/** One row per instalment of a confirmed contract with what has been paid on it, net of refunds. */
export const balances = (branches?: { in: string[] }): Prisma.Sql => Prisma.sql`
  SELECT r.id, r.seq, r.due_date, r.amount, c.number AS contract_number,
    COALESCE(SUM(CASE WHEN p.kind = 'PAYMENT' THEN p.amount ELSE -p.amount END), 0) AS paid
  FROM receivables r
  JOIN contracts c ON c.id = r.contract_id AND c.status = 'CONFIRMED'
  LEFT JOIN payments p ON p.receivable_id = r.id
  WHERE ${inBranches(Prisma.sql`r.branch_id`, branches)}
  GROUP BY r.id, c.number`;

/** Over `balances`: what is still owed, and the part of it past its due date. float8: exact in JS. */
export const owedColumns = (today: string): Prisma.Sql => Prisma.sql`
  COALESCE(SUM(GREATEST(amount - paid, 0)), 0)::float8 AS outstanding,
  COALESCE(SUM(GREATEST(amount - paid, 0)) FILTER (WHERE due_date < ${today}::date), 0)::float8
    AS overdue`;

export const isUnique = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';

export const day = (date: Date): string => date.toISOString().slice(0, 10);
export type Tx = Prisma.TransactionClient;
