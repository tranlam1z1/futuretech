import { describe, expect, it } from 'vitest';
import { vnDay, vnToday } from './vn-day.js';

describe('vnToday', () => {
  it('is already the next day from midnight in Vietnam', () => {
    // 2026-12-17 17:30 UTC = 2026-12-18 00:30 in Vietnam.
    expect(vnToday(new Date('2026-12-17T17:30:00Z'))).toBe('2026-12-18');
  });

  it('is still today just before midnight in Vietnam', () => {
    expect(vnToday(new Date('2026-12-17T16:59:59Z'))).toBe('2026-12-17');
  });
});

describe('vnDay', () => {
  it('is UTC midnight of the Vietnamese day', () => {
    const now = new Date('2026-12-17T20:00:00Z'); // 03:00 on 18 Dec in Vietnam
    expect(vnDay(0, now).toISOString()).toBe('2026-12-18T00:00:00.000Z');
  });

  it('moves by whole days', () => {
    const now = new Date('2026-12-31T18:00:00Z'); // 01:00 on 1 Jan in Vietnam
    expect(vnDay(2, now).toISOString()).toBe('2027-01-03T00:00:00.000Z');
    expect(vnDay(-1, now).toISOString()).toBe('2026-12-31T00:00:00.000Z');
  });
});
