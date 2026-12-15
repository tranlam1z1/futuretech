import { expect, test } from 'vitest';
import { generateSignInCode, normalizeSignInCode } from './sign-in-code.js';

test('codes are short to type, unambiguous and not repeated', () => {
  const codes = Array.from({ length: 200 }, generateSignInCode);
  for (const code of codes) expect(code).toMatch(/^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
  expect(new Set(codes).size).toBe(codes.length);
});

test('what a child types is forgiven for case, spaces and the dash', () => {
  expect(normalizeSignInCode(' abcde fghjk ')).toBe('ABCDEFGHJK');
  expect(normalizeSignInCode('ABCDE-FGHJK')).toBe('ABCDEFGHJK');
});
