import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { findStudent, studentCode } from '../../people/application/students.js';
import { attendanceWindowEnd } from '../domain/schedule.js';
import {
  canManageBranch,
  conflict,
  forbidden,
  invalid,
  isAssigned,
  isOffice,
  mayRecordAttendance,
  requireManage,
  visibleSessions,
} from './access.js';
import { findSession } from './sessions.js';
import { findClass, sessionItem } from './classes.js';

export type Status = 'PRESENT' | 'LATE' | 'ABSENT_EXCUSED' | 'ABSENT_UNEXCUSED';
const EARLY_MS = 60 * 60_000;

const withDetail = {
  student: true,
  changes: { orderBy: { at: 'asc' } },
} as const;
type Record_ = Prisma.AttendanceGetPayload<{ include: typeof withDetail }>;

async function names(db: Db, ids: string[]) {
  const people = await db.user.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, name: true },
  });
  return new Map(people.map((p) => [p.id, p.name]));
}

/** The class roster plus makeup guests, each with their record and its history. */
async function roster(db: Db, sessionId: string, classId: string) {
  const [enrolled, records] = await Promise.all([
    db.enrollment.findMany({ where: { classId, status: 'ACTIVE' }, include: { student: true } }),
    db.attendance.findMany({ where: { sessionId }, include: withDetail }),
  ]);
  const people = await names(
    db,
    records.flatMap((r) => r.changes.map((c) => c.changedBy)),
  );
  const byStudent = new Map<string, Record_>(records.map((r) => [r.studentId, r]));
  const row = (
    student: { id: string; name: string; number: number },
    enrollmentId: string,
    record?: Record_,
  ) => ({
    studentId: student.id,
    name: student.name,
    code: studentCode(student.number),
    enrollmentId: record?.enrollmentId ?? enrollmentId,
    kind: record?.kind ?? ('REGULAR' as const),
    status: record?.status ?? null,
    history: (record?.changes ?? []).map((c) => ({
      from: c.fromStatus,
      to: c.toStatus,
      reason: c.reason,
      at: c.at.toISOString(),
      byName: people.get(c.changedBy) ?? '',
    })),
  });
  const regular = enrolled.map((e) => row(e.student, e.id, byStudent.get(e.studentId)));
  const known = new Set(enrolled.map((e) => e.studentId));
  const guests = records
    .filter((r) => !known.has(r.studentId))
    .map((r) => row(r.student, r.enrollmentId, r));
  return [...regular, ...guests].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export async function getSession(ctx: IdentityContext, actor: Actor, id: string) {
  const session = await findSession(ctx.prisma, actor, id);
  const manages = canManageBranch(actor, session.class.branchId);
  const records = mayRecordAttendance(
    actor,
    session.class.branchId,
    await isAssigned(ctx.prisma, actor, session),
  );
  return {
    ...sessionItem(session.class, session),
    cancelReason: session.cancelReason,
    roster: await roster(ctx.prisma, id, session.classId),
    canRecord: records && session.status !== 'CANCELLED',
    canManage: manages,
  };
}

/**
 * Records attendance. A teacher may do it from an hour before the session until the end of the
 * next day; later, only academic staff. Changing a recorded status needs a reason and is kept.
 */
export async function recordAttendance(
  ctx: IdentityContext,
  actor: Actor,
  sessionId: string,
  records: { studentId: string; status: Status; reason?: string }[],
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM class_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const session = await findSession(tx, actor, sessionId);
    if (!mayRecordAttendance(actor, session.class.branchId, await isAssigned(tx, actor, session))) {
      throw forbidden('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    if (session.status === 'CANCELLED') {
      throw conflict('SESSION_CANCELLED', 'Buổi học đã hủy, không điểm danh');
    }
    const now = Date.now();
    if (now < session.startsAt.getTime() - EARLY_MS) {
      throw conflict('TOO_EARLY', 'Chưa đến giờ điểm danh');
    }
    // Only the academic office corrects late: a branch manager or a teacher elsewhere does not.
    const office = isOffice(actor, session.class.branchId);
    if (!office && now > attendanceWindowEnd(session.startsAt).getTime()) {
      throw forbidden('WINDOW_CLOSED', 'Đã quá thời hạn điểm danh, hãy nhờ bộ phận học vụ');
    }

    let written = 0;
    for (const input of records) {
      const enrollment = await tx.enrollment.findFirst({
        where: { studentId: input.studentId, classId: session.classId, status: 'ACTIVE' },
      });
      const existing = await tx.attendance.findUnique({
        where: { sessionId_studentId: { sessionId, studentId: input.studentId } },
      });
      if (!enrollment && !existing) {
        throw invalid('NOT_ENROLLED', 'Học viên không thuộc lớp này');
      }
      if (existing?.status === input.status) continue;
      // "Expected" is a placeholder for a booked makeup, not a recorded status.
      const changing = existing !== null && existing.status !== 'EXPECTED';
      const reason = input.reason?.trim();
      if (changing && !reason) {
        throw invalid('REASON_REQUIRED', 'Cần ghi lý do khi sửa điểm danh đã lưu');
      }
      const record = existing
        ? await tx.attendance.update({
            where: { id: existing.id },
            data: { status: input.status, recordedBy: actor.userId },
          })
        : await tx.attendance.create({
            data: {
              sessionId,
              studentId: input.studentId,
              enrollmentId: enrollment!.id,
              status: input.status,
              recordedBy: actor.userId,
            },
          });
      await tx.attendanceChange.create({
        data: {
          attendanceId: record.id,
          changedBy: actor.userId,
          fromStatus: existing?.status ?? null,
          toStatus: input.status,
          reason: changing ? reason : null,
        },
      });
      written += 1;
    }
    if (written > 0) {
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'attendance.recorded',
        objectType: 'session',
        objectId: sessionId,
        branchId: session.class.branchId,
        data: { records: written },
      });
    }
  });
  return getSession(ctx, actor, sessionId);
}

/** Books a student of one class into a session of another class of the same course. */
export async function bookMakeup(
  ctx: IdentityContext,
  actor: Actor,
  sessionId: string,
  input: { studentId: string; missedSessionId: string },
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM class_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
    const target = await findSession(tx, actor, sessionId);
    requireManage(actor, target.class.branchId);
    await findStudent(tx, actor, input.studentId, 'students:manage');
    // A session of another branch does not exist for this person.
    const missed = await findSession(tx, actor, input.missedSessionId);
    const enrollment = await tx.enrollment.findFirst({
      where: { studentId: input.studentId, classId: missed.classId, status: 'ACTIVE' },
    });
    if (!enrollment) throw invalid('NOT_ENROLLED', 'Học viên không học lớp có buổi đã nghỉ');
    if (missed.class.courseId !== target.class.courseId || missed.classId === target.classId) {
      throw invalid('DIFFERENT_COURSE', 'Học bù phải ở lớp khác của cùng khóa học');
    }
    if (target.status === 'CANCELLED' || target.startsAt.getTime() < Date.now()) {
      throw conflict('INVALID_STATE', 'Buổi học bù đã hủy hoặc đã qua');
    }
    const madeUp = await tx.attendance.count({
      where: {
        studentId: input.studentId,
        makeupForSessionId: missed.id,
        status: { in: ['EXPECTED', 'PRESENT', 'LATE'] },
        session: { status: { not: 'CANCELLED' } },
      },
    });
    if (madeUp) throw conflict('ALREADY_MADE_UP', 'Buổi nghỉ này đã có lịch học bù');
    if (await tx.attendance.count({ where: { sessionId, studentId: input.studentId } })) {
      throw conflict('ALREADY_BOOKED', 'Học viên đã có trong buổi này');
    }
    const record = await tx.attendance.create({
      data: {
        sessionId,
        studentId: input.studentId,
        enrollmentId: enrollment.id,
        kind: 'MAKEUP',
        status: 'EXPECTED',
        makeupForSessionId: missed.id,
        recordedBy: actor.userId,
      },
    });
    await tx.attendanceChange.create({
      data: { attendanceId: record.id, changedBy: actor.userId, toStatus: 'EXPECTED' },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'attendance.makeup_booked',
      objectType: 'session',
      objectId: sessionId,
      branchId: target.class.branchId,
    });
  });
  return getSession(ctx, actor, sessionId);
}

/** Absences of a class's students, each with the makeup booked for it, newest first. */
export async function listAbsences(ctx: IdentityContext, actor: Actor, classId: string) {
  const klass = await findClass(ctx.prisma, actor, classId);
  requireManage(actor, klass.branchId);
  const absent = await ctx.prisma.attendance.findMany({
    where: {
      session: { classId },
      kind: 'REGULAR',
      status: { in: ['ABSENT_EXCUSED', 'ABSENT_UNEXCUSED'] },
    },
    include: { student: true, session: true },
    orderBy: { session: { startsAt: 'desc' } },
    take: 500,
  });
  const makeups = await ctx.prisma.attendance.findMany({
    where: { kind: 'MAKEUP', makeupForSessionId: { in: absent.map((a) => a.sessionId) } },
    include: { session: { include: { class: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return {
    items: absent.map((a) => ({
      studentId: a.studentId,
      studentName: a.student.name,
      sessionId: a.sessionId,
      sessionNumber: a.session.number,
      startsAt: a.session.startsAt.toISOString(),
      excused: a.status === 'ABSENT_EXCUSED',
      makeups: makeups
        .filter((m) => m.studentId === a.studentId && m.makeupForSessionId === a.sessionId)
        .map((m) => ({
          sessionId: m.sessionId,
          className: m.session.class.name,
          startsAt: m.session.startsAt.toISOString(),
          status: m.status,
          cancelled: m.session.status === 'CANCELLED',
        })),
    })),
  };
}

/** Upcoming sessions of other classes of the same course that this person may book into. */
export async function makeupOptions(ctx: IdentityContext, actor: Actor, missedSessionId: string) {
  const missed = await findSession(ctx.prisma, actor, missedSessionId);
  requireManage(actor, missed.class.branchId);
  const rows = await ctx.prisma.classSession.findMany({
    where: {
      AND: [
        visibleSessions(actor),
        {
          classId: { not: missed.classId },
          class: { courseId: missed.class.courseId },
          status: { in: ['PLANNED', 'CONFIRMED'] },
          startsAt: { gt: new Date() },
        },
      ],
    },
    include: { class: true, room: true, teacher: true },
    orderBy: { startsAt: 'asc' },
    take: 100,
  });
  return {
    items: rows
      .filter((s) => canManageBranch(actor, s.class.branchId))
      .map((s) => sessionItem(s.class, s)),
  };
}
