import { expect, test } from 'vitest';
import { normalizeIdentifier } from './identifier.js';

test('emails are trimmed and lower-cased', () => {
  expect(normalizeIdentifier('  Admin@Example.VN ')).toEqual({ email: 'admin@example.vn' });
});

test.each(['0912345678', '+84912345678', '84912345678', '0912 345 678', '0912.345.678'])(
  'Vietnamese phone %s has one canonical form',
  (raw) => {
    expect(normalizeIdentifier(raw)).toEqual({ phone: '+84912345678' });
  },
);

test.each(['', 'abc', '12345', 'a@b', 'a b@c.vn', '09123456789012'])('refuses %j', (raw) => {
  expect(normalizeIdentifier(raw)).toBeNull();
});
