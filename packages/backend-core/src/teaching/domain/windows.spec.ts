import { describe, expect, test } from 'vitest';
import { readWindow, teachWindow } from './windows.js';

const starts = new Date('2027-01-04T10:30:00Z'); // 17:30 in Vietnam
const ends = new Date('2027-01-04T12:00:00Z'); // 19:00
const at = (iso: string) => new Date(iso).getTime();

describe('readWindow', () => {
  test('opens 7 days before the session and closes a day after it ends', () => {
    const w = readWindow(starts, ends);
    expect(w.from.toISOString()).toBe('2026-12-28T10:30:00.000Z');
    expect(w.until.toISOString()).toBe('2027-01-05T12:00:00.000Z');
  });
});

describe('teachWindow', () => {
  test('opens an hour before and closes at the end of the Vietnamese day', () => {
    const w = teachWindow(starts, ends);
    expect(w.from.toISOString()).toBe('2027-01-04T09:30:00.000Z');
    expect(w.until.toISOString()).toBe('2027-01-04T17:00:00.000Z'); // 24:00 in Vietnam
  });

  test('uses the Vietnamese date of the end, not the UTC date', () => {
    const late = new Date('2027-01-04T16:30:00Z'); // 23:30 on the 4th in Vietnam
    const lateEnd = new Date('2027-01-04T17:30:00Z'); // 00:30 on the 5th
    expect(teachWindow(late, lateEnd).until.toISOString()).toBe('2027-01-05T17:00:00.000Z');
  });

  test('includes both edges of the window', () => {
    const w = teachWindow(starts, ends);
    expect(w.contains(at('2027-01-04T09:30:00Z'))).toBe(true);
    expect(w.contains(at('2027-01-04T09:29:59Z'))).toBe(false);
    expect(w.contains(at('2027-01-04T17:00:00Z'))).toBe(true);
    expect(w.contains(at('2027-01-04T17:00:01Z'))).toBe(false);
  });
});
