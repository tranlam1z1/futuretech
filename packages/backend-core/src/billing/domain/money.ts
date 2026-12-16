/** All money is whole dong. Fractions never exist: percentages round down. */
export type DiscountType = 'FIXED' | 'PERCENT';

export interface Totals {
  listAmount: number;
  discountAmount: number;
  total: number;
}

export function discountOf(listAmount: number, type: DiscountType, value: number): number {
  const raw = type === 'PERCENT' ? Math.floor((listAmount * value) / 100) : value;
  // A discount never takes more than the list price.
  return Math.min(Math.max(raw, 0), listAmount);
}

export function totalsOf(
  unitAmount: number,
  quantity: number,
  discount?: { type: DiscountType; value: number },
): Totals {
  const listAmount = unitAmount * quantity;
  const discountAmount = discount ? discountOf(listAmount, discount.type, discount.value) : 0;
  return { listAmount, discountAmount, total: listAmount - discountAmount };
}

export interface Instalment {
  dueDate: string;
  amount: number;
}

export const MAX_INSTALMENTS = 12;

/** What is wrong with a payment schedule, or `null`. */
export function scheduleProblem(total: number, schedule: readonly Instalment[]): string | null {
  if (total === 0) return schedule.length === 0 ? null : 'Hợp đồng 0 đồng không có đợt thu';
  if (schedule.length === 0) return 'Cần ít nhất một đợt thu';
  if (schedule.length > MAX_INSTALMENTS) return `Tối đa ${MAX_INSTALMENTS} đợt thu`;
  if (schedule.some((i) => !Number.isInteger(i.amount) || i.amount <= 0)) {
    return 'Mỗi đợt thu phải là số tiền dương';
  }
  const sum = schedule.reduce((a, i) => a + i.amount, 0);
  return sum === total ? null : `Các đợt thu cộng lại ${sum} đồng, hợp đồng là ${total} đồng`;
}

export type ReceivableStatus = 'OPEN' | 'PARTIAL' | 'PAID' | 'OVERDUE';

/** `today` and `dueDate` are `YYYY-MM-DD` Vietnamese days. A paid instalment is never overdue. */
export function receivableStatus(
  amount: number,
  paid: number,
  dueDate: string,
  today: string,
): ReceivableStatus {
  if (paid >= amount) return 'PAID';
  if (dueDate < today) return 'OVERDUE';
  return paid > 0 ? 'PARTIAL' : 'OPEN';
}

/** Today in Vietnam, as `YYYY-MM-DD`. */
export const vnToday = (now = new Date()): string =>
  new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
