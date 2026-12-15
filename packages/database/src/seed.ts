import { createPrismaClient } from './index.js';
import { seed } from './seed-data.js';

try {
  process.loadEnvFile(new URL('../../../.env', import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to seed synthetic data in production');
}

const prisma = createPrismaClient(url);
try {
  await seed(prisma);
  process.stdout.write('Seed complete (synthetic data)\n');
} finally {
  await prisma.$disconnect();
}
