import { describe, expect, it } from 'vitest';
import { ownerAt } from './attribution.js';

describe('ownerAt', () => {
  const leads = [
    { assigneeId: 'second', at: 200 },
    { assigneeId: 'first', at: 100 },
  ];

  it('credits the lead that enrolled the student most recently before the contract', () => {
    expect(ownerAt(leads, 150)).toBe('first');
    expect(ownerAt(leads, 200)).toBe('second');
    expect(ownerAt(leads, 900)).toBe('second');
  });

  it('falls back to the first lead for a contract made before any enrolment', () => {
    expect(ownerAt(leads, 50)).toBe('first');
  });

  it('keeps an unassigned lead as unassigned and skips students without a lead', () => {
    expect(ownerAt([{ assigneeId: null, at: 1 }], 5)).toBeNull();
    expect(ownerAt([], 5)).toBeUndefined();
  });
});
