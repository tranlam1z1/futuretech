import { describe, expect, test } from 'vitest';
import { LOST_REASONS, moveProblem, STAGES } from './pipeline.js';

describe('moveProblem', () => {
  test.each([
    ['NEW', 'CONTACTED'],
    ['CONTACTED', 'REGISTERED'],
    ['TRIALED', 'REGISTERED'],
    ['NEW', 'LOST'],
    ['REGISTERED', 'LOST'],
    ['LOST', 'CONTACTED'],
  ] as const)('allows %s → %s', (from, to) => {
    expect(moveProblem(from, to)).toBeNull();
  });

  test.each([
    ['NEW', 'REGISTERED'],
    ['NEW', 'TRIALED'],
    ['CONTACTED', 'NEW'],
    ['REGISTERED', 'CONTACTED'],
    ['LOST', 'REGISTERED'],
    ['ENROLLED', 'LOST'],
    ['ENROLLED', 'CONTACTED'],
    ['NEW', 'NEW'],
  ] as const)('refuses %s → %s', (from, to) => {
    expect(moveProblem(from, to)).not.toBeNull();
  });

  test('keeps the trial steps and enrolment for their own actions', () => {
    expect(moveProblem('CONTACTED', 'TRIAL_BOOKED')).toMatch(/học thử/);
    expect(moveProblem('TRIAL_BOOKED', 'TRIALED')).toMatch(/học thử/);
    expect(moveProblem('REGISTERED', 'ENROLLED')).toMatch(/nhập học/i);
  });

  test('lists the stages in order, with a reason list for lost leads', () => {
    expect(STAGES).toEqual([
      'NEW',
      'CONTACTED',
      'TRIAL_BOOKED',
      'TRIALED',
      'REGISTERED',
      'ENROLLED',
      'LOST',
    ]);
    expect(LOST_REASONS).toContain('PRICE');
  });
});
