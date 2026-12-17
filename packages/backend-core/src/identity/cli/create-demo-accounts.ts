import { randomBytes, randomUUID } from 'node:crypto';
import { open } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createPrismaClient } from '@futuretech/database';
import { loadDotEnv } from '../../env.js';
import { grantProblem, ROLES, type Grant } from '../domain/access.js';
import { hashPassword } from '../domain/password.js';

loadDotEnv();
if (!['development', 'test'].includes(process.env.NODE_ENV ?? '')) {
  throw new Error('Demo accounts require NODE_ENV=development or test');
}
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
  throw new Error('Demo accounts require a local database');
}

const destination = new URL(
  `../../../../../.env.demo-accounts.${randomUUID()}.json`,
  import.meta.url,
);
// Reserve a Git-ignored file before changing data. Never print credentials to logs.
const file = await open(destination, 'wx', 0o600);
const prisma = createPrismaClient(url);
try {
  const result = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('identity.demo-accounts'))`;
      const branch = await tx.branch.upsert({
        where: { code: 'DEMO' },
        create: { code: 'DEMO', name: 'Cơ sở demo — dữ liệu giả' },
        update: {},
      });
      if (branch.name !== 'Cơ sở demo — dữ liệu giả' || !branch.active) {
        throw new Error('DEMO branch is occupied or inactive');
      }
      const accounts: {
        role: string;
        email: string;
        temporaryPassword: string | null;
        created: boolean;
      }[] = [];
      let parentId = '';
      let adminId = '';
      for (const role of ROLES.filter((r) => r !== 'STUDENT')) {
        const email = `${role.toLowerCase().replaceAll('_', '-')}@demo.futuretech.test`;
        const name = `Demo ${role}`;
        const kind = role === 'PARENT' ? 'PARENT' : 'STAFF';
        const existing = await tx.user.findUnique({ where: { email } });
        if (existing && (existing.name !== name || existing.kind !== kind)) {
          throw new Error(`Demo identifier already in use: ${email}`);
        }
        let userId = existing?.id;
        let temporaryPassword: string | null = null;
        if (!userId) {
          const globalGrant: Grant = { role, branchId: null };
          const grant = grantProblem(globalGrant) ? { role, branchId: branch.id } : globalGrant;
          temporaryPassword = randomBytes(18).toString('base64url');
          const user = await tx.user.create({
            data: {
              name,
              email,
              kind,
              passwordHash: await hashPassword(temporaryPassword),
              mustChangePassword: true,
              grants: { create: grant },
            },
          });
          userId = user.id;
          await tx.auditEvent.create({
            data: {
              action: 'user.created',
              objectType: 'user',
              objectId: userId,
              requestId: 'cli-demo',
              data: { synthetic: true, role },
            },
          });
        }
        if (role === 'PARENT') parentId = userId;
        if (role === 'ADMIN') adminId = userId;
        accounts.push({ role, email, temporaryPassword, created: !existing });
      }
      const studentUser = await tx.user.upsert({
        where: { id: 'de000000-0000-4000-8000-000000000002' },
        create: {
          id: 'de000000-0000-4000-8000-000000000002',
          name: 'Học viên demo — dữ liệu giả',
          kind: 'STUDENT',
          passwordHash: '!',
          mustChangePassword: false,
          grants: { create: { role: 'STUDENT' } },
        },
        update: {},
      });
      if (studentUser.kind !== 'STUDENT' || studentUser.name !== 'Học viên demo — dữ liệu giả') {
        throw new Error('Demo student identifier already in use');
      }
      const student = await tx.student.upsert({
        where: { id: 'de000000-0000-4000-8000-000000000001' },
        create: {
          id: 'de000000-0000-4000-8000-000000000001',
          name: studentUser.name,
          birthDate: new Date('2016-01-01T00:00:00Z'),
          branchId: branch.id,
          userId: studentUser.id,
        },
        update: {},
      });
      const guardian = await tx.guardian.upsert({
        where: { id: 'de000000-0000-4000-8000-000000000003' },
        create: {
          id: 'de000000-0000-4000-8000-000000000003',
          name: 'Phụ huynh demo — dữ liệu giả',
          phone: '0000000000',
          email: 'parent@demo.futuretech.test',
          userId: parentId,
        },
        update: {},
      });
      if (student.userId !== studentUser.id || guardian.userId !== parentId) {
        throw new Error('Demo profiles have different account links');
      }
      await tx.guardianLink.upsert({
        where: { guardianId_studentId: { guardianId: guardian.id, studentId: student.id } },
        create: {
          guardianId: guardian.id,
          studentId: student.id,
          relationship: 'OTHER',
          verifiedAt: new Date(),
          verifiedBy: adminId,
        },
        update: {},
      });
      await tx.auditEvent.create({
        data: {
          action: 'demo.accounts_seeded',
          objectType: 'branch',
          objectId: branch.id,
          requestId: 'cli-demo',
          data: { synthetic: true, created: accounts.filter((a) => a.created).length },
        },
      });
      return {
        accounts,
        studentId: student.id,
        studentNumber: student.number,
        branchCode: branch.code,
      };
    },
    { timeout: 30_000 },
  );
  await file.writeFile(`${JSON.stringify(result, null, 2)}\n`);
  process.stdout.write(
    `Created ${result.accounts.filter((a) => a.created).length} email accounts; existing accounts preserved.\n`,
  );
  process.stdout.write(`Credentials: ${fileURLToPath(destination)}\n`);
  process.stdout.write('Student: issue a one-time code from the demo student profile.\n');
} finally {
  await file.close();
  await prisma.$disconnect();
}
