import { describe, expect, test } from 'vitest';
import {
  attendanceWindowEnd,
  generateSessions,
  type Rule,
  rulesProblem,
  sessionTimes,
} from './schedule.js';

const rule = (weekday: number, start = '17:30', end = '19:00', roomId = 'r1'): Rule => ({
  weekday,
  start,
  end,
  roomId,
});

describe('generateSessions', () => {
  test('follows the weekly rules in date order from the start date', () => {
    // 2027-01-04 is a Monday.
    const out = generateSessions({ startDate: '2027-01-04', count: 5, rules: [rule(3), rule(1)] });
    expect(out.map((s) => [s.date, s.start])).toEqual([
      ['2027-01-04', '17:30'],
      ['2027-01-06', '17:30'],
      ['2027-01-11', '17:30'],
      ['2027-01-13', '17:30'],
      ['2027-01-18', '17:30'],
    ]);
  });

  test('starts on the first matching day, even when the start date is not one', () => {
    const out = generateSessions({ startDate: '2027-01-05', count: 2, rules: [rule(1)] });
    expect(out.map((s) => s.date)).toEqual(['2027-01-11', '2027-01-18']);
  });

  test('puts two rules of the same day in time order', () => {
    const out = generateSessions({
      startDate: '2027-01-04',
      count: 2,
      rules: [rule(1, '19:30', '21:00', 'b'), rule(1, '08:00', '09:30', 'a')],
    });
    expect(out.map((s) => s.roomId)).toEqual(['a', 'b']);
  });

  test('crosses month and year ends', () => {
    const out = generateSessions({ startDate: '2027-12-27', count: 3, rules: [rule(1)] });
    expect(out.map((s) => s.date)).toEqual(['2027-12-27', '2028-01-03', '2028-01-10']);
  });
});

describe('rulesProblem', () => {
  test.each([
    [[], 'no rules'],
    [[rule(0)], 'weekday 0'],
    [[rule(8)], 'weekday 8'],
    [[rule(1, '19:00', '17:30')], 'ends before it starts'],
    [[rule(1, '17:30', '17:45')], 'shorter than 30 minutes'],
    [[rule(1, '08:00', '14:00')], 'longer than 5 hours'],
    [[rule(1, '25:00', '26:00')], 'not a time'],
    [[rule(1, '17:30', '19:00'), rule(1, '18:00', '19:30')], 'overlap on the same day'],
  ])('refuses %j (%s)', (rules) => {
    expect(rulesProblem(rules)).not.toBeNull();
  });

  test('accepts two lessons a week', () => {
    expect(rulesProblem([rule(1), rule(4)])).toBeNull();
  });
});

describe('Vietnam time', () => {
  test('a local date and time become the right instant', () => {
    const { startsAt, endsAt } = sessionTimes('2027-01-04', '17:30', '19:00');
    expect(startsAt.toISOString()).toBe('2027-01-04T10:30:00.000Z');
    expect(endsAt.toISOString()).toBe('2027-01-04T12:00:00.000Z');
  });
});

describe('attendanceWindowEnd', () => {
  test('is the end of the day after the session, in Vietnam', () => {
    const startsAt = new Date('2027-01-04T10:30:00Z'); // 17:30 on 4 January in Vietnam
    expect(attendanceWindowEnd(startsAt).toISOString()).toBe('2027-01-05T17:00:00.000Z');
  });

  test('uses the Vietnamese date for a late-evening session', () => {
    const startsAt = new Date('2027-01-04T16:30:00Z'); // 23:30 on 4 January in Vietnam
    expect(attendanceWindowEnd(startsAt).toISOString()).toBe('2027-01-05T17:00:00.000Z');
  });

  test('uses the next Vietnamese date for a session just after local midnight', () => {
    const startsAt = new Date('2027-01-04T17:30:00Z'); // 00:30 on 5 January in Vietnam
    expect(attendanceWindowEnd(startsAt).toISOString()).toBe('2027-01-06T17:00:00.000Z');
  });
});
