import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, test } from 'vitest';
import { prisma } from './database.js';

afterAll(() => prisma.$disconnect());

const email = () => `${randomUUID()}@example.test`;
const user = (data: { email?: string; phone?: string }) =>
  prisma.user.create({ data: { name: 'Synthetic', passwordHash: 'x', ...data } });

describe('identity constraints', () => {
  test('an account needs an email or a phone', async () => {
    await expect(user({})).rejects.toThrow(/users_identifier_check/);
  });

  test('an email belongs to one account', async () => {
    const address = email();
    await user({ email: address });
    await expect(user({ email: address })).rejects.toThrow(/Unique constraint/);
  });

  test('an org-wide role cannot be granted twice', async () => {
    const { id } = await user({ email: email() });
    const grant = () => prisma.roleGrant.create({ data: { userId: id, role: 'ADMIN' } });
    await grant();
    await expect(grant()).rejects.toThrow(/Unique constraint/);
  });

  test('audit events cannot be changed or removed', async () => {
    const event = await prisma.auditEvent.create({
      data: { action: 'test', objectType: 'test' },
    });
    const where = { id: event.id };
    await expect(prisma.auditEvent.update({ where, data: { action: 'x' } })).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.auditEvent.delete({ where })).rejects.toThrow(/append-only/);
  });
});
