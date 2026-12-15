import { createPrismaClient, testDatabaseUrl } from '../src/index.js';

try {
  process.loadEnvFile(new URL('../../../.env', import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

export const prisma = createPrismaClient(testDatabaseUrl(process.env.DATABASE_URL ?? ''));
