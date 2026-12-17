import { describe, expect, it } from 'vitest';
import { maskName, ranking } from './results.js';

describe('maskName', () => {
  it('keeps the family name and initials only', () => {
    expect(maskName('Nguyễn Văn An')).toBe('Nguyễn V. A.');
    expect(maskName('  Đỗ   đức ')).toBe('Đỗ Đ.');
    expect(maskName('An')).toBe('A.');
  });
});

describe('ranking', () => {
  it('orders by round then score, shares ties and drops unscored work', () => {
    const entry = (id: string, round: number, score: number | null, pastScores: number[] = []) => ({
      id,
      round,
      score,
      pastScores,
    });
    const rows = ranking([
      entry('out', 1, 90),
      entry('a', 2, 50, [60]),
      entry('b', 2, 50, [70]),
      entry('none', 1, null),
    ]);
    expect(rows.map((r) => [r.entry.id, r.rank])).toEqual([
      ['a', 1],
      ['b', 1],
      ['out', 3],
    ]);
  });
});
