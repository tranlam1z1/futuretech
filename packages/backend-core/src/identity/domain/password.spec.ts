import { describe, expect, test } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  test('uses salted Argon2id', async () => {
    const [a, b] = await Promise.all([
      hashPassword('correct horse battery'),
      hashPassword('correct horse battery'),
    ]);
    expect(a).toMatch(/^argon2id\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain('correct');
  });

  test('accepts only the right password', async () => {
    const stored = await hashPassword('correct horse battery');
    await expect(verifyPassword('correct horse battery', stored)).resolves.toBe(true);
    await expect(verifyPassword('correct horse batterY', stored)).resolves.toBe(false);
  });

  test('rejects a damaged hash instead of throwing', async () => {
    await expect(verifyPassword('x', 'plaintext')).resolves.toBe(false);
  });
});
