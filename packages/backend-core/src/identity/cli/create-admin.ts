/**
 * Creates the first administrator; the web cannot, because accounts are admin-provisioned.
 * Usage: npm run admin:create -- --name "Họ tên" --email a@example.vn
 */
import { createPrismaClient } from '@futuretech/database';
import { parseArgs } from 'node:util';
import { loadDotEnv } from '../../env.js';
import { createUser } from '../application/users.js';

const { values } = parseArgs({
  options: { name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' } },
});
if (!values.name || !(values.email || values.phone)) {
  process.stderr.write('Usage: --name <name> (--email <email> | --phone <phone>)\n');
  process.exit(2);
}

loadDotEnv();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');

const prisma = createPrismaClient(url);
try {
  const { temporaryPassword } = await createUser(
    { prisma, mfaKey: Buffer.alloc(0) },
    null,
    { ...values, name: values.name, roles: [{ role: 'ADMIN', branchId: null }] },
    { requestId: 'cli' },
  );
  process.stdout.write(`Temporary password (shown once): ${temporaryPassword}\n`);
} catch (error) {
  process.stderr.write(`${(error as Error).message}\n`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
