import type { Prisma } from '@futuretech/database';
import { issueIfEligible } from '../../assessment/application/certificates.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { findStudent, studentCode } from '../../people/application/students.js';
import { day } from '../../people/application/students.js';
import { enrollmentWarnings } from '../domain/enrollment.js';
import { conflict, invalid, lockClasses, notFound, requireManage } from './access.js';
import { findClass } from './classes.js';

const SEATS = ['PENDING', 'ACTIVE'] as const;
const include = { student: true } as const;
type Row = Prisma.EnrollmentGetPayload<{ include: typeof include }>;

const view = (e: Row) => ({
  id: e.id,
  studentId: e.studentId,
  studentName: e.student.name,
  studentCode: studentCode(e.student.number),
  classId: e.classId,
  status: e.status,
  overrides: e.overrides,
  reason: e.reason,
});

async function requireSeat(db: Db, classId: string, capacity: number) {
  const taken = await db.enrollment.count({ where: { classId, status: { in: [...SEATS] } } });
  if (taken >= capacity) throw conflict('CLASS_FULL', 'Lớp đã đủ sĩ số');
}

const audit = (
  db: Db,
  meta: RequestMeta,
  actor: Actor,
  action: string,
  e: { id: string },
  branchId: string,
  data = {},
) =>
  recordAudit(db, meta, {
    actorId: actor.userId,
    action,
    objectType: 'enrollment',
    objectId: e.id,
    branchId,
    data,
  });

/** Needs rights over the class (to run it) and over the student (to place them). */
async function enrollInto(
  tx: Db,
  actor: Actor,
  meta: RequestMeta,
  classId: string,
  studentId: string,
  options: { overrideWarnings?: boolean; transferredFromId?: string; reason?: string },
) {
  await lockClasses(tx, classId);
  const klass = await findClass(tx, actor, classId);
  requireManage(actor, klass.branchId);
  const student = await findStudent(tx, actor, studentId, 'students:manage');
  if (!student.active || !klass.active) {
    throw conflict('INACTIVE', 'Hồ sơ học viên hoặc lớp đã ngừng');
  }
  const existing = await tx.enrollment.findUnique({
    where: { studentId_classId: { studentId, classId } },
  });
  if (existing && existing.status !== 'DROPPED' && existing.status !== 'TRANSFERRED') {
    throw conflict('ALREADY_ENROLLED', 'Học viên đã có trong lớp này');
  }
  await requireSeat(tx, classId, klass.capacity);

  const course = await tx.course.findUniqueOrThrow({ where: { id: klass.courseId } });
  const finished = await tx.enrollment.findMany({
    where: { studentId, status: 'COMPLETED' },
    select: { class: { select: { courseId: true } } },
  });
  const warnings = enrollmentWarnings(
    {
      birthDate: day(student.birthDate),
      ageMin: course.ageMin,
      ageMax: course.ageMax,
      prerequisiteId: course.prerequisiteId,
      finished: new Set(finished.map((f) => f.class.courseId)),
    },
    new Date(),
  );
  if (warnings.length > 0 && !options.overrideWarnings) {
    throw conflict(
      'WARNINGS',
      'Có cảnh báo cần xác nhận',
      warnings.map((warning) => ({ warning })),
    );
  }
  const data = {
    status: 'ACTIVE' as const,
    overrides: warnings,
    reason: options.reason ?? null,
    transferredFromId: options.transferredFromId ?? null,
    startedAt: new Date(),
    endedAt: null,
  };
  const row = existing
    ? await tx.enrollment.update({
        where: { id: existing.id },
        data: { ...data, version: { increment: 1 } },
        include,
      })
    : await tx.enrollment.create({ data: { studentId, classId, ...data }, include });
  await audit(tx, meta, actor, 'enrollment.created', row, klass.branchId, { overrides: warnings });
  return row;
}

export async function enroll(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  input: { studentId: string; overrideWarnings?: boolean },
  meta: RequestMeta,
) {
  const row = await ctx.prisma.$transaction((tx) =>
    enrollInto(tx, actor, meta, classId, input.studentId, input),
  );
  return view(row);
}

async function findEnrollment(db: Db, actor: Actor, id: string) {
  const row = await db.enrollment.findUnique({
    where: { id },
    include: { ...include, class: true },
  });
  if (!row) throw notFound();
  await findClass(db, actor, row.classId);
  requireManage(actor, row.class.branchId);
  return row;
}

type Change = 'hold' | 'resume' | 'drop' | 'complete';
export const MAX_HOLDS = 2;
const FROM: Record<Change, string[]> = {
  hold: ['ACTIVE'],
  resume: ['HOLD'],
  drop: ['PENDING', 'ACTIVE', 'HOLD'],
  complete: ['ACTIVE'],
};
const TO = { hold: 'HOLD', resume: 'ACTIVE', drop: 'DROPPED', complete: 'COMPLETED' } as const;

export async function changeEnrollment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  change: Change,
  meta: RequestMeta,
  reason?: string,
) {
  const result = await ctx.prisma.$transaction(async (tx) => {
    const first = await findEnrollment(tx, actor, id);
    await lockClasses(tx, first.classId);
    const row = await findEnrollment(tx, actor, id);
    if (!FROM[change].includes(row.status)) {
      throw conflict('INVALID_STATE', 'Trạng thái ghi danh không cho phép thao tác này');
    }
    if (change === 'resume') await requireSeat(tx, row.classId, row.class.capacity);
    if (change === 'hold') {
      // D-065 (Q04): a place is held at most twice per enrolment.
      const holds = await tx.auditEvent.count({
        where: { objectType: 'enrollment', objectId: id, action: 'enrollment.held' },
      });
      if (holds >= MAX_HOLDS) {
        throw conflict('HOLD_LIMIT', `Mỗi ghi danh chỉ bảo lưu tối đa ${MAX_HOLDS} lần`);
      }
    }
    const ended = change === 'drop' || change === 'complete';
    const updated = await tx.enrollment.update({
      where: { id },
      data: {
        status: TO[change],
        reason: reason ?? row.reason,
        endedAt: ended ? new Date() : null,
        version: { increment: 1 },
      },
      include,
    });
    const action = { hold: 'held', resume: 'resumed', drop: 'dropped', complete: 'completed' }[
      change
    ];
    await audit(tx, meta, actor, `enrollment.${action}`, updated, row.class.branchId);
    return view(updated);
  });
  if (change === 'complete') await issueIfEligible(ctx, actor, id, meta);
  return result;
}

/** Closes this enrolment and opens one in another class of the same course. */
export async function transferEnrollment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { toClassId: string; reason: string },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const first = await findEnrollment(tx, actor, id);
    // Both classes, in a fixed order, then read again: two transfers of one enrolment cannot both win.
    await lockClasses(tx, first.classId, input.toClassId);
    const row = await findEnrollment(tx, actor, id);
    if (row.status !== 'ACTIVE' && row.status !== 'HOLD') {
      throw conflict('INVALID_STATE', 'Trạng thái ghi danh không cho phép thao tác này');
    }
    // A class of another branch does not exist for this person, so it cannot be probed.
    const target = await findClass(tx, actor, input.toClassId);
    requireManage(actor, target.branchId);
    if (target.courseId !== row.class.courseId || target.id === row.classId) {
      throw invalid('DIFFERENT_COURSE', 'Chỉ chuyển sang lớp khác của cùng khóa học');
    }
    const created = await enrollInto(tx, actor, meta, target.id, row.studentId, {
      overrideWarnings: true,
      transferredFromId: row.id,
      reason: input.reason,
    });
    await tx.enrollment.update({
      where: { id },
      data: {
        status: 'TRANSFERRED',
        endedAt: new Date(),
        reason: input.reason,
        version: { increment: 1 },
      },
    });
    await audit(tx, meta, actor, 'enrollment.transferred', row, row.class.branchId);
    return view(created);
  });
}

export async function enrollmentHistory(ctx: IdentityContext, actor: Actor, id: string) {
  await findEnrollment(ctx.prisma, actor, id);
  const events = await ctx.prisma.auditEvent.findMany({
    where: { objectType: 'enrollment', objectId: id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  const people = await ctx.prisma.user.findMany({
    where: { id: { in: [...new Set(events.flatMap((e) => e.actorId ?? []))] } },
    select: { id: true, name: true },
  });
  const names = new Map(people.map((p) => [p.id, p.name]));
  return {
    items: events.map((e) => ({
      action: e.action,
      at: e.createdAt.toISOString(),
      actorName: e.actorId ? (names.get(e.actorId) ?? null) : null,
    })),
  };
}
