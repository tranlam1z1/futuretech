/**
 * Refund policy chosen under D-065 (Q04). A suggestion for the person recording the refund; the
 * amount they record is still theirs to decide and is audited.
 *
 * - No session of the contract has taken place yet: everything paid comes back.
 * - Fewer than half have: what was paid beyond the sessions used, less a 10% handling fee.
 * - Half or more: nothing; the family may hold the place instead.
 *
 * A session counts as used once it has taken place, whether or not the student came.
 */
export type RefundRule = 'NOT_STARTED' | 'BEFORE_HALF' | 'PAST_HALF';

export const REFUND_FEE_PERCENT = 10;

export interface RefundQuote {
  rule: RefundRule;
  amount: number;
  sessionsBought: number;
  sessionsUsed: number;
}

export function refundQuote(input: {
  total: number;
  paid: number;
  sessionsBought: number;
  sessionsUsed: number;
}): RefundQuote {
  const paid = Math.max(0, input.paid);
  const bought = Math.max(0, input.sessionsBought);
  const used = Math.min(Math.max(0, input.sessionsUsed), bought);
  const base = { sessionsBought: bought, sessionsUsed: used };
  if (used === 0) return { ...base, rule: 'NOT_STARTED', amount: paid };
  if (used * 2 >= bought) return { ...base, rule: 'PAST_HALF', amount: 0 };
  // Whole dong; the family is never asked to pay for a fraction of a session in their favour.
  const consumed = Math.ceil((input.total * used) / bought);
  const unused = Math.max(0, paid - consumed);
  return {
    ...base,
    rule: 'BEFORE_HALF',
    amount: Math.floor((unused * (100 - REFUND_FEE_PERCENT)) / 100),
  };
}
