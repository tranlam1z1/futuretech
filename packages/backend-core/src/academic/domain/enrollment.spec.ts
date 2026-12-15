import { describe, expect, test } from 'vitest';
import { enrollmentWarnings, ageOn } from './enrollment.js';

describe('ageOn', () => {
  test('counts completed years on the given day', () => {
    expect(ageOn('2016-05-20', new Date('2027-05-19T00:00:00Z'))).toBe(10);
    expect(ageOn('2016-05-20', new Date('2027-05-20T00:00:00Z'))).toBe(11);
    expect(ageOn('2016-02-29', new Date('2027-02-28T00:00:00Z'))).toBe(10);
  });
});

describe('enrollmentWarnings', () => {
  const base = { birthDate: '2016-05-20', ageMin: 6, ageMax: 9, finished: new Set<string>() };
  const at = new Date('2027-01-04T00:00:00Z'); // age 10

  test('warns about an age outside the course range', () => {
    expect(enrollmentWarnings({ ...base, prerequisiteId: null }, at)).toEqual(['AGE']);
    expect(enrollmentWarnings({ ...base, ageMax: 12, prerequisiteId: null }, at)).toEqual([]);
  });

  test('warns when the prerequisite course is not finished', () => {
    const input = { ...base, ageMax: 12, prerequisiteId: 'c0' };
    expect(enrollmentWarnings(input, at)).toEqual(['PREREQUISITE']);
    expect(enrollmentWarnings({ ...input, finished: new Set(['c0']) }, at)).toEqual([]);
  });

  test('reports both', () => {
    expect(enrollmentWarnings({ ...base, prerequisiteId: 'c0' }, at)).toEqual([
      'AGE',
      'PREREQUISITE',
    ]);
  });
});
