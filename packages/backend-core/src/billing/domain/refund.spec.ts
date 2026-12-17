import { describe, expect, it } from 'vitest';
import { refundQuote } from './refund.js';

describe('refundQuote', () => {
  const contract = { total: 2_400_000, sessionsBought: 24 };

  it('returns everything paid before the first session', () => {
    expect(refundQuote({ ...contract, paid: 1_000_000, sessionsUsed: 0 })).toMatchObject({
      rule: 'NOT_STARTED',
      amount: 1_000_000,
    });
  });

  it('returns what was paid beyond the sessions used, less 10%, before half the course', () => {
    // 6 of 24 used: 600 000 consumed, 1 800 000 unused, 1 620 000 back.
    expect(refundQuote({ ...contract, paid: 2_400_000, sessionsUsed: 6 })).toMatchObject({
      rule: 'BEFORE_HALF',
      amount: 1_620_000,
    });
    // Paid less than what was used: nothing to return.
    expect(refundQuote({ ...contract, paid: 500_000, sessionsUsed: 6 }).amount).toBe(0);
  });

  it('returns nothing from half the course on', () => {
    expect(refundQuote({ ...contract, paid: 2_400_000, sessionsUsed: 12 })).toMatchObject({
      rule: 'PAST_HALF',
      amount: 0,
    });
  });

  it('stays in whole dong and never exceeds what was paid', () => {
    const quote = refundQuote({
      total: 1_000_001,
      paid: 1_000_001,
      sessionsBought: 3,
      sessionsUsed: 1,
    });
    expect(Number.isInteger(quote.amount)).toBe(true);
    expect(quote.amount).toBeLessThanOrEqual(1_000_001);
    expect(refundQuote({ total: 100, paid: 100, sessionsBought: 0, sessionsUsed: 0 }).amount).toBe(
      100,
    );
  });
});
