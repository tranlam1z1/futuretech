import { expect, test } from 'vitest';
import { pickNext } from './pick.js';

test('gives the lead to whoever has waited longest, never-assigned first', () => {
  expect(
    pickNext([
      { id: 'a', lastAssignedAt: new Date('2027-01-02') },
      { id: 'b', lastAssignedAt: null },
      { id: 'c', lastAssignedAt: new Date('2027-01-01') },
    ]),
  ).toBe('b');
  expect(
    pickNext([
      { id: 'a', lastAssignedAt: new Date('2027-01-02') },
      { id: 'c', lastAssignedAt: new Date('2027-01-01') },
    ]),
  ).toBe('c');
});

test('breaks a tie by id so the result is stable, and returns null for nobody', () => {
  expect(
    pickNext([
      { id: 'b', lastAssignedAt: null },
      { id: 'a', lastAssignedAt: null },
    ]),
  ).toBe('a');
  expect(pickNext([])).toBeNull();
});
