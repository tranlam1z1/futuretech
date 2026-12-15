import { randomBytes } from 'node:crypto';
import { expect, test } from 'vitest';
import { open, seal } from './secret-box.js';

const key = randomBytes(32);

test('round-trips without storing the plaintext', () => {
  const sealed = seal('JBSWY3DPEHPK3PXP', key);
  expect(sealed).not.toContain('JBSWY3DP');
  expect(open(sealed, key)).toBe('JBSWY3DPEHPK3PXP');
});

test('refuses a tampered value and a different key', () => {
  const sealed = seal('secret', key);
  const bytes = Buffer.from(sealed, 'base64');
  bytes[bytes.length - 1]! ^= 1;
  expect(() => open(bytes.toString('base64'), key)).toThrow();
  expect(() => open(sealed, randomBytes(32))).toThrow();
});
