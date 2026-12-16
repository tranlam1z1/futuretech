import { describe, expect, it } from 'vitest';
import { periodOf } from './business-reports.js';

describe('periodOf', () => {
  const now = new Date('2026-12-16T20:00:00Z'); // 03:00 on 17 December in Vietnam

  it('defaults to the last 30 Vietnamese days, today included', () => {
    expect(periodOf({}, now)).toMatchObject({ from: '2026-11-18', to: '2026-12-17' });
  });

  it('includes the whole last day and starts at Vietnamese midnight', () => {
    const p = periodOf({ from: '2026-12-01', to: '2026-12-02' }, now);
    expect(p.start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(p.end.toISOString()).toBe('2026-12-02T17:00:00.000Z');
  });
});
