import { moveOpenDebt } from '../../billing/application/transfer.js';
import type { Prisma } from '@futuretech/database';
import { DomainError } from '../../identity/domain/errors.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import { type Actor, revokeSessions } from '../../identity/application/sessions.js';
import { type Page, paging, requireScope } from '../../identity/application/users.js';
import type { Permission } from '../../identity/domain/access.js';

export const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
export const stale = () =>
  new DomainError('conflict', 'STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');

export interface StudentRecord {
  id: string;
  code: string;
  name: string;
  birthDate: string;
  school: string | null;
  grade: string | null;
  interests: string | null;
  abilities: string | null;
  branchId: string;
  active: boolean;
  version: number;
}

export interface GuardianOfStudent {
  linkId: string;
  guardianId: string;
  name: string;
  phone: string;
  email: string | null;
  relationship: 'FATHER' | 'MOTHER' | 'OTHER';
  verified: boolean;
  hasAccount: boolean;
  version: number;
}

export type StudentDetailRecord = StudentRecord & { guardians: GuardianOfStudent[] };

export interface StudentFields {
  name: string;
  birthDate: string;
  school?: string;
  grade?: string;
  interests?: string;
  abilities?: string;
  branchId: string;
}

export const studentCode = (number: number) => `HV-${String(number).padStart(6, '0')}`;
export const day = (date: Date) => date.toISOString().slice(0, 10);

type Row = Prisma.StudentGetPayload<object>;
const view = (row: Row): StudentRecord => ({
  id: row.id,
  code: studentCode(row.number),
  name: row.name,
  birthDate: day(row.birthDate),
  school: row.school,
  grade: row.grade,
  interests: row.interests,
  abilities: row.abilities,
  branchId: row.branchId,
  active: row.active,
  version: row.version,
});

/** Students the actor may reach with this permission. Everything else is "not found". */
export function studentScope(actor: Actor, permission: Permission): Prisma.StudentWhereInput {
  const scope = requireScope(actor, permission);
  if (scope === 'all') return {};
  // Reading also reaches students enrolled in the branch's own classes (never for changes).
  if (permission !== 'students:read') return { branchId: { in: scope } };
  return {
    OR: [
      { branchId: { in: scope } },
      {
        enrollments: {
          some: {
            status: { in: ['PENDING', 'ACTIVE', 'HOLD'] },
            class: { branchId: { in: scope } },
          },
        },
      },
    ],
  };
}

export async function findStudent(
  db: Db,
  actor: Actor,
  id: string,
  permission: Permission,
): Promise<Row> {
  const row = await db.student.findFirst({
    where: { AND: [{ id }, studentScope(actor, permission)] },
  });
  if (!row) throw notFound();
  return row;
}

/** The target branch must be one the actor manages, and open. */
async function checkBranch(db: Db, actor: Actor, branchId: string): Promise<void> {
  const scope = requireScope(actor, 'students:manage');
  if (scope !== 'all' && !scope.includes(branchId)) {
    throw new DomainError('forbidden', 'FORBIDDEN', 'Bạn không quản lý cơ sở này');
  }
  const branch = await db.branch.findFirst({ where: { id: branchId, active: true } });
  if (!branch) {
    throw new DomainError('validation', 'INVALID_BRANCH', 'Cơ sở không tồn tại hoặc đã ngừng');
  }
}

const data = (input: StudentFields) => ({
  name: input.name,
  birthDate: new Date(`${input.birthDate}T00:00:00Z`),
  school: input.school || null,
  grade: input.grade || null,
  interests: input.interests || null,
  abilities: input.abilities || null,
  branchId: input.branchId,
});

/** Accepts `HV-000012`, `12` or part of a name. */
const matching = (search: string): Prisma.StudentWhereInput => {
  const number = Number(/^(?:hv-?)?0*(\d{1,9})$/i.exec(search)?.[1]);
  const byName = { name: { contains: search, mode: 'insensitive' as const } };
  return number ? { OR: [byName, { number }] } : byName;
};

export async function listStudents(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & { search?: string },
) {
  const where: Prisma.StudentWhereInput = {
    AND: [studentScope(actor, 'students:read'), query.search ? matching(query.search) : {}],
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.student.findMany({
      where,
      orderBy: [{ name: 'asc' }, { number: 'asc' }],
      ...paging(query),
    }),
    ctx.prisma.student.count({ where }),
  ]);
  return { items: rows.map(view), total, page: query.page, pageSize: query.pageSize };
}

export async function getStudent(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
): Promise<StudentDetailRecord> {
  const row = await findStudent(ctx.prisma, actor, id, 'students:read');
  const scope = requireScope(actor, 'students:read');
  const reaches = (branchId: string) => scope === 'all' || scope.includes(branchId);
  const links = await ctx.prisma.guardianLink.findMany({
    where: { studentId: id, revokedAt: null },
    include: {
      guardian: {
        include: {
          links: {
            where: { revokedAt: null },
            include: { student: { select: { branchId: true } } },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  return {
    ...view(row),
    guardians: links.map(({ guardian, ...link }) => {
      // A record shared with another branch stays hidden until this branch has checked it:
      // otherwise typing a phone number would reveal who it belongs to.
      const hidden =
        guardian.links.some((l) => !reaches(l.student.branchId)) &&
        !guardian.links.some((l) => l.verifiedAt && reaches(l.student.branchId));
      return {
        linkId: link.id,
        guardianId: guardian.id,
        name: hidden ? '' : guardian.name,
        // Only the student's own branch sees the number; reading through a class does not.
        phone: reaches(row.branchId) ? guardian.phone : '',
        email: hidden ? null : guardian.email,
        relationship: link.relationship,
        verified: link.verifiedAt !== null,
        hasAccount: !hidden && guardian.userId !== null,
        version: guardian.version,
      };
    }),
  };
}

export async function createStudent(
  ctx: IdentityContext,
  actor: Actor,
  input: StudentFields,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await checkBranch(tx, actor, input.branchId);
    const row = await tx.student.create({ data: data(input) });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'student.created',
      objectType: 'student',
      objectId: row.id,
      branchId: row.branchId,
    });
    return view(row);
  });
}

/** Serialises changes to one student's codes and sessions. */
export const lockStudent = (db: Db, id: string) =>
  db.$queryRaw`SELECT id FROM students WHERE id = ${id}::uuid FOR UPDATE`;

/** Ends every way an archived or revoked student could still be signed in. */
export async function cutStudentAccess(db: Db, studentId: string): Promise<void> {
  await db.studentCode.updateMany({
    where: { studentId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  const student = await db.student.findUniqueOrThrow({ where: { id: studentId } });
  if (student.userId) await revokeSessions(db, student.userId);
}

export async function updateStudent(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: StudentFields & { active: boolean; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await lockStudent(tx, id);
    const before = await findStudent(tx, actor, id, 'students:manage');
    if (input.branchId !== before.branchId) await checkBranch(tx, actor, input.branchId);
    const { count } = await tx.student.updateMany({
      where: { id, version: input.version },
      data: { ...data(input), active: input.active, version: { increment: 1 } },
    });
    if (count === 0) throw stale();
    if (input.branchId !== before.branchId) {
      await tx.studentTransfer.create({
        data: {
          studentId: id,
          fromBranchId: before.branchId,
          toBranchId: input.branchId,
          actorId: actor.userId,
        },
      });
      await moveOpenDebt(tx, id, input.branchId);
    }
    // A code or session handed out by the old branch must not follow the student.
    if (!input.active || input.branchId !== before.branchId) await cutStudentAccess(tx, id);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: input.active ? 'student.updated' : 'student.archived',
      objectType: 'student',
      objectId: id,
      branchId: input.branchId,
    });
    return view(await tx.student.findUniqueOrThrow({ where: { id } }));
  });
}
