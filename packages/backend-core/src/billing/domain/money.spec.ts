import { describe, expect, it } from 'vitest';
import { discountOf, receivableStatus, scheduleProblem, totalsOf, vnToday } from './money.js';

describe('totalsOf', () => {
  it('multiplies by quantity and takes a fixed discount', () => {
    expect(totalsOf(200_000, 12, { type: 'FIXED', value: 100_000 })).toEqual({
      listAmount: 2_400_000,
      discountAmount: 100_000,
      total: 2_300_000,
    });
  });
  it('rounds a percentage down to whole dong', () => {
    expect(discountOf(1_000_001, 'PERCENT', 10)).toBe(100_000);
  });
  it('never discounts more than the price', () => {
    expect(totalsOf(500_000, 1, { type: 'FIXED', value: 900_000 }).total).toBe(0);
    expect(discountOf(100, 'PERCENT', 100)).toBe(100);
  });
  it('has no discount by default', () => {
    expect(totalsOf(300_000, 1).total).toBe(300_000);
  });
});

describe('scheduleProblem', () => {
  const at = (amount: number) => ({ dueDate: '2026-12-20', amount });
  it('accepts instalments that add up exactly', () => {
    expect(scheduleProblem(1000, [at(400), at(600)])).toBeNull();
  });
  it('names a sum that differs', () => {
    expect(scheduleProblem(1000, [at(400), at(500)])).toContain('900');
  });
  it('rejects zero, negative and fractional amounts', () => {
    expect(scheduleProblem(1000, [at(1000), at(0)])).not.toBeNull();
    expect(scheduleProblem(1000, [at(1500), at(-500)])).not.toBeNull();
    expect(scheduleProblem(1, [at(0.5), at(0.5)])).not.toBeNull();
  });
  it('wants no schedule for a free contract and one for a priced contract', () => {
    expect(scheduleProblem(0, [])).toBeNull();
    expect(scheduleProblem(0, [at(1)])).not.toBeNull();
    expect(scheduleProblem(5, [])).not.toBeNull();
  });
  it('caps the number of instalments', () => {
    expect(
      scheduleProblem(
        13,
        Array.from({ length: 13 }, () => at(1)),
      ),
    ).not.toBeNull();
  });
});

describe('receivableStatus', () => {
  it('is overdue only when unpaid after the due day', () => {
    expect(receivableStatus(100, 0, '2026-12-15', '2026-12-16')).toBe('OVERDUE');
    expect(receivableStatus(100, 40, '2026-12-15', '2026-12-16')).toBe('OVERDUE');
    expect(receivableStatus(100, 0, '2026-12-16', '2026-12-16')).toBe('OPEN');
    expect(receivableStatus(100, 40, '2026-12-20', '2026-12-16')).toBe('PARTIAL');
  });
  it('is paid once fully paid, even when late', () => {
    expect(receivableStatus(100, 100, '2026-01-01', '2026-12-16')).toBe('PAID');
  });
});

it('reads the Vietnamese day', () => {
  expect(vnToday(new Date('2026-12-16T20:00:00Z'))).toBe('2026-12-17');
});
