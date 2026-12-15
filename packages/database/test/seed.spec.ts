import { afterAll, expect, test } from 'vitest';
import { seed } from '../src/seed-data.js';
import { prisma } from './database.js';

afterAll(() => prisma.$disconnect());

test('migrated database accepts the seed twice without duplicates', async () => {
  await seed(prisma);
  await seed(prisma);
  expect(await prisma.systemSetting.count({ where: { key: 'seed.dataset' } })).toBe(1);
});
