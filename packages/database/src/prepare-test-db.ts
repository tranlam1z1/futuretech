/** Creates `<database>_test` when missing and applies every migration to it. */
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createPrismaClient } from './index.js';
import { testDatabaseUrl } from './test-database.js';

try {
  process.loadEnvFile(new URL('../../../.env', import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const target = testDatabaseUrl(url);
const name = new URL(target).pathname.slice(1);
if (!/^\w+$/.test(name)) throw new Error(`Unsupported database name: ${name}`);

const prisma = createPrismaClient(url);
try {
  const found = await prisma.$queryRaw<
    unknown[]
  >`SELECT 1 FROM pg_database WHERE datname = ${name}`;
  if (found.length === 0) await prisma.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
} finally {
  await prisma.$disconnect();
}

execSync('npx prisma migrate deploy', {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, DATABASE_URL: target },
  stdio: 'inherit',
});
