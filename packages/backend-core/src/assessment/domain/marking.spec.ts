import { describe, expect, test } from 'vitest';
import {
  certificateProblems,
  finalScore,
  isLate,
  manualProblem,
  markQuestion,
  markQuiz,
  percent,
  questionProblem,
  type QuestionCopy,
} from './marking.js';

const q = (over: Partial<QuestionCopy>): QuestionCopy => ({
  id: 'q',
  kind: 'SINGLE',
  prompt: '?',
  options: ['a', 'b'],
  answer: 1,
  points: 2,
  ...over,
});

describe('questionProblem', () => {
  test('accepts a well-formed key for every kind', () => {
    expect(questionProblem('SINGLE', ['a', 'b'], 0)).toBeNull();
    expect(questionProblem('TRUE_FALSE', [], false)).toBeNull();
    expect(questionProblem('FILL_BLANK', [], ['x'])).toBeNull();
    expect(questionProblem('ESSAY', [], null)).toBeNull();
  });
  test('rejects a key that does not fit', () => {
    expect(questionProblem('SINGLE', ['a', 'b'], 2)).not.toBeNull();
    expect(questionProblem('SINGLE', ['a', 'A'], 0)).not.toBeNull();
    expect(questionProblem('SINGLE', ['a'], 0)).not.toBeNull();
    expect(questionProblem('TRUE_FALSE', [], 'true')).not.toBeNull();
    expect(questionProblem('FILL_BLANK', [], [' '])).not.toBeNull();
    expect(questionProblem('ESSAY', ['a'], null)).not.toBeNull();
  });
});

describe('markQuestion', () => {
  test('single choice and true/false compare strictly', () => {
    expect(markQuestion(q({}), 1)).toBe(2);
    expect(markQuestion(q({}), '1')).toBe(0);
    expect(markQuestion(q({ kind: 'TRUE_FALSE', answer: true }), true)).toBe(2);
    expect(markQuestion(q({ kind: 'TRUE_FALSE', answer: true }), 'true')).toBe(0);
  });
  test('fill blank ignores case and spacing, and takes any accepted answer', () => {
    const blank = q({ kind: 'FILL_BLANK', options: [], answer: ['Con  mèo', 'cat'] });
    expect(markQuestion(blank, ' con mèo ')).toBe(2);
    expect(markQuestion(blank, 'CAT')).toBe(2);
    expect(markQuestion(blank, 'dog')).toBe(0);
    expect(markQuestion(blank, undefined)).toBe(0);
  });
  test('an essay is left for the teacher', () => {
    expect(markQuestion(q({ kind: 'ESSAY', options: [], answer: null }), 'text')).toBeNull();
  });
});

describe('markQuiz', () => {
  test('sums closed questions and flags essays', () => {
    const essay = q({ id: 'e', kind: 'ESSAY', options: [], answer: null });
    expect(markQuiz([q({ id: 'a' }), q({ id: 'b' }), essay], { a: 1, b: 0 })).toEqual({
      auto: 2,
      needsHand: true,
    });
  });
});

describe('manualProblem', () => {
  const limits = { a: 4, b: 2 };
  test('needs every item inside its limit', () => {
    expect(manualProblem(limits, { a: 4, b: 0 })).toBeNull();
    expect(manualProblem(limits, { a: 5, b: 0 })).not.toBeNull();
    expect(manualProblem(limits, { a: 1.5, b: 0 })).not.toBeNull();
    expect(manualProblem(limits, { a: 1 })).not.toBeNull();
    expect(manualProblem(limits, { a: 1, b: 1, c: 1 })).not.toBeNull();
  });
});

describe('isLate', () => {
  const startedAt = new Date('2026-01-01T10:00:00Z');
  test('after the due date, or after limit plus grace', () => {
    const now = new Date('2026-01-01T10:10:20Z');
    expect(isLate({ now, dueAt: null, startedAt, timeLimitMin: 10 })).toBe(false);
    expect(
      isLate({ now: new Date('2026-01-01T10:10:31Z'), dueAt: null, startedAt, timeLimitMin: 10 }),
    ).toBe(true);
    expect(
      isLate({ now, dueAt: new Date('2026-01-01T10:00:00Z'), startedAt, timeLimitMin: null }),
    ).toBe(true);
    expect(isLate({ now, dueAt: null, startedAt, timeLimitMin: null })).toBe(false);
  });
});

describe('certificate', () => {
  const rule = { minAttendance: 80, minAverage: 50 };
  test('rounds down and needs a published grade', () => {
    expect(percent(799, 1000)).toBe(79);
    expect(percent(1, 0)).toBe(0);
    expect(certificateProblems({ attendanceRate: 80, averageScore: 50, graded: 1 }, rule)).toEqual(
      [],
    );
    expect(
      certificateProblems({ attendanceRate: 79, averageScore: 90, graded: 1 }, rule),
    ).toHaveLength(1);
    expect(
      certificateProblems({ attendanceRate: 100, averageScore: 0, graded: 0 }, rule),
    ).toHaveLength(1);
  });
});

test('course mark weighs attendance 30 and assignments 70', () => {
  expect(finalScore({ attendanceRate: 100, averageScore: 50, graded: 2 })).toBe(65);
  expect(finalScore({ attendanceRate: 80, averageScore: 0, graded: 0 })).toBe(80);
});
