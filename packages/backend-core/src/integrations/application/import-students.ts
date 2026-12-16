import { createHash } from 'node:crypto';
import type { Prisma } from '@futuretech/database';
import { invalid, notFound } from '../../academic/application/access.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { MAX_BYTES, MAX_ROWS, parseCsv } from '../domain/csv.js';
import { checkHeader, parseStudentRow, type StudentRow } from '../domain/student-rows.js';

const KIND = 'student';

export type RowStatus = 'CREATE' | 'EXISTS' | 'ERROR';
export interface RowResult {
  line: number;
  externalId: string;
  status: RowStatus;
  message?: string;
  warning?: string;
}

const lower = (text: string) => text.trim().toLowerCase();

/** Serialises imports of one source, so two runs of the same file cannot both create. */
const lockSource = (db: Db, source: string) =>
  db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`import:${source}`}))`;

interface Plan {
  results: RowResult[];
  create: StudentRow[];
}

/** Decides, row by row, what a run would do. Writes nothing. */
async function plan(db: Db, source: string, text: string, today: Date): Promise<Plan> {
  const table = parseCsv(text);
  const [header, ...lines] = table;
  const headerProblem = header ? checkHeader(header) : 'File trống';
  if (!header || headerProblem) throw invalid('INVALID_FILE', headerProblem ?? 'File trống');
  if (lines.length === 0) throw invalid('INVALID_FILE', 'File không có dòng dữ liệu');
  if (lines.length > MAX_ROWS) {
    throw invalid('INVALID_FILE', `Tối đa ${MAX_ROWS} dòng mỗi lần nhập`);
  }

  const parsed = lines.map((cells, i) => parseStudentRow(header, cells, i + 2, today));
  const ids = parsed.flatMap((p) => (p.ok ? [p.row.externalId] : []));
  const known = new Set(
    (
      await db.externalId.findMany({
        where: { source, kind: KIND, externalId: { in: ids } },
        select: { externalId: true },
      })
    ).map((e) => e.externalId),
  );
  const phones = parsed.flatMap((p) => (p.ok && p.row.guardian ? [p.row.guardian.phone] : []));
  const guardians = new Map(
    (await db.guardian.findMany({ where: { phone: { in: phones } } })).map((g) => [
      g.phone,
      g.name,
    ]),
  );
  const names = parsed.flatMap((p) => (p.ok ? [p.row.name] : []));
  const twins = await db.student.findMany({
    where: { name: { in: names, mode: 'insensitive' } },
    select: { name: true, birthDate: true },
  });
  const twinKeys = new Set(
    twins.map((s) => `${lower(s.name)}|${s.birthDate.toISOString().slice(0, 10)}`),
  );

  const seen = new Set<string>();
  const phoneNames = new Map<string, string>();
  const results: RowResult[] = [];
  const create: StudentRow[] = [];
  for (const p of parsed) {
    if (!p.ok) {
      results.push({ line: p.line, externalId: p.externalId, status: 'ERROR', message: p.message });
      continue;
    }
    const { row } = p;
    const base = { line: row.line, externalId: row.externalId };
    if (seen.has(row.externalId)) {
      results.push({ ...base, status: 'ERROR', message: 'ma_ngoai trùng trong file' });
      continue;
    }
    seen.add(row.externalId);
    if (known.has(row.externalId)) {
      results.push({ ...base, status: 'EXISTS' });
      continue;
    }
    const phone = row.guardian?.phone;
    const owner = phone ? (guardians.get(phone) ?? phoneNames.get(phone)) : undefined;
    if (row.guardian && owner !== undefined && lower(owner) !== lower(row.guardian.name)) {
      results.push({
        ...base,
        status: 'ERROR',
        message: 'GUARDIAN_EXISTS: số điện thoại đã thuộc phụ huynh khác tên',
      });
      continue;
    }
    if (row.guardian) phoneNames.set(row.guardian.phone, row.guardian.name);
    const twin = twinKeys.has(`${lower(row.name)}|${row.birthDate}`);
    results.push({
      ...base,
      status: 'CREATE',
      ...(twin ? { warning: 'Đã có học viên cùng tên và ngày sinh' } : {}),
    });
    create.push(row);
  }
  return { results, create };
}

async function write(
  tx: Prisma.TransactionClient,
  source: string,
  branchId: string,
  rows: readonly StudentRow[],
  jobId: string,
) {
  for (const row of rows) {
    const student = await tx.student.create({
      data: {
        name: row.name,
        birthDate: new Date(`${row.birthDate}T00:00:00Z`),
        school: row.school,
        grade: row.grade,
        branchId,
      },
    });
    await tx.externalId.create({
      data: { source, kind: KIND, externalId: row.externalId, entityId: student.id, jobId },
    });
    if (!row.guardian) continue;
    const guardian = await tx.guardian.upsert({
      where: { phone: row.guardian.phone },
      create: { name: row.guardian.name, phone: row.guardian.phone, email: row.guardian.email },
      update: {},
    });
    // Imported links start unverified: staff confirm the family before the portal opens.
    await tx.guardianLink.create({
      data: {
        guardianId: guardian.id,
        studentId: student.id,
        relationship: row.guardian.relationship,
      },
    });
  }
}

export interface ImportInput {
  source: string;
  branchId: string;
  text: string;
  commit: boolean;
}

export async function importStudents(
  ctx: IdentityContext,
  actor: Actor,
  input: ImportInput,
  meta: RequestMeta,
) {
  const scope = requireScope(actor, 'integrations:manage');
  if (scope !== 'all' && !scope.includes(input.branchId)) throw notFound();
  if (Buffer.byteLength(input.text) > MAX_BYTES)
    throw invalid('INVALID_FILE', 'File quá lớn (tối đa 1 MB)');
  const branch = await ctx.prisma.branch.findFirst({ where: { id: input.branchId, active: true } });
  if (!branch) throw invalid('INVALID_BRANCH', 'Cơ sở không tồn tại hoặc đã ngừng');

  const fileHash = createHash('sha256').update(input.text).digest('hex');
  const today = new Date();
  return ctx.prisma.$transaction(async (tx) => {
    await lockSource(tx, input.source);
    const { results, create } = await plan(tx, input.source, input.text, today);
    const errors = results.filter((r) => r.status === 'ERROR').length;
    const existing = results.filter((r) => r.status === 'EXISTS').length;
    const committed = input.commit && errors === 0;
    // A blocked commit changes nothing and leaves no job: only runs that count are kept.
    const blocked = input.commit && !committed;
    const counts = { rows: results.length, created: create.length, existing, errors };
    if (blocked) return { jobId: null, committed, ...counts, items: results };
    const job = await tx.importJob.create({
      data: {
        kind: KIND,
        source: input.source,
        branchId: input.branchId,
        mode: committed ? 'COMMIT' : 'DRY_RUN',
        fileHash,
        ...counts,
        createdBy: actor.userId,
      },
    });
    if (committed) {
      await write(tx, input.source, input.branchId, create, job.id);
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'import.students',
        objectType: 'import_job',
        objectId: job.id,
        branchId: input.branchId,
        data: { source: input.source, created: create.length, existing, rows: counts.rows },
      });
    }
    return { jobId: job.id, committed, ...counts, items: results };
  });
}

/** Recent runs, newest first, for the screen that shows what was imported when. */
export async function listImportJobs(ctx: IdentityContext, actor: Actor) {
  const scope = requireScope(actor, 'integrations:manage');
  const rows = await ctx.prisma.importJob.findMany({
    where: scope === 'all' ? {} : { branchId: { in: scope } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return {
    items: rows.map((j) => ({
      id: j.id,
      source: j.source,
      branchId: j.branchId,
      mode: j.mode,
      rows: j.rows,
      created: j.created,
      existing: j.existing,
      errors: j.errors,
      createdAt: j.createdAt.toISOString(),
    })),
  };
}
