import { afterAll, expect, test } from 'vitest';
import { createPrismaClient } from '../src/index.js';
import { seed } from '../src/seed-data.js';

try {
  process.loadEnvFile(new URL('../../../.env', import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const prisma = createPrismaClient(process.env.DATABASE_URL ?? '');
afterAll(() => prisma.$disconnect());

test('migrated database accepts the seed twice without duplicates', async () => {
  await seed(prisma);
  await seed(prisma);
  expect(await prisma.systemSetting.count({ where: { key: 'seed.dataset' } })).toBe(1);
});
