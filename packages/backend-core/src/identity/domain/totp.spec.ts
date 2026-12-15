import { describe, expect, test } from 'vitest';
import { generateTotpSecret, matchTotp, totpCode } from './totp.js';

// RFC 6238 appendix B, SHA-1 seed "12345678901234567890" (last 6 of the 8 published digits).
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const stepAt = (seconds: number) => Math.floor(seconds / 30);

describe('TOTP', () => {
  test.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ])('matches the RFC vector at T=%i', (seconds, code) => {
    expect(totpCode(SECRET, stepAt(seconds))).toBe(code);
  });

  const now = new Date(1234567890 * 1000);
  const step = stepAt(1234567890);

  test('accepts one step of clock drift, not two', () => {
    expect(matchTotp(SECRET, totpCode(SECRET, step - 1), now, null)).toBe(step - 1);
    expect(matchTotp(SECRET, totpCode(SECRET, step + 1), now, null)).toBe(step + 1);
    expect(matchTotp(SECRET, totpCode(SECRET, step - 2), now, null)).toBeNull();
  });

  test('refuses a step that was already used', () => {
    expect(matchTotp(SECRET, totpCode(SECRET, step), now, step)).toBeNull();
    expect(matchTotp(SECRET, totpCode(SECRET, step - 1), now, step)).toBeNull();
  });

  test('refuses malformed input', () => {
    expect(matchTotp(SECRET, '12345', now, null)).toBeNull();
    expect(matchTotp(SECRET, '', now, null)).toBeNull();
  });

  test('generates 160-bit base32 secrets', () => {
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateTotpSecret()).not.toBe(generateTotpSecret());
  });
});
