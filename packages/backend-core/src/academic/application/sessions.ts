import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { paging } from '../../identity/application/users.js';
import {
  canManageBranch,
  conflict,
  forbidden,
  invalid,
  isAssigned,
  mayRecordAttendance,
  notFound,
  requireManage,
  stale,
  visibleSessions,
} from './access.js';
import { attendanceWindowEnd } from '../domain/schedule.js';
import { sessionItem } from './classes.js';
import { pinLesson } from './pin.js';
import { asScheduleConflict, findConflict, scheduleConflict } from './scheduling.js';

const include = { class: true, room: true, teacher: true } as const;
type Row = Prisma.ClassSessionGetPayload<{ include: typeof include }>;

const item = (s: Row) => sessionItem(s.class, s);

export async function findSession(db: Db, actor: Actor, id: string) {
  const session = await db.classSession.findFirst({
    where: { AND: [{ id }, visibleSessions(actor)] },
    include,
  });
  if (!session) throw notFound();
  return session;
}

export async function listSessions(
  ctx: IdentityContext,
  actor: Actor,
  query: {
    from: string;
    to: string;
    classId?: string;
    roomId?: string;
    teacherId?: string;
    page: number;
    pageSize: number;
  },
) {
  const from = new Date(query.from);
  const to = new Date(query.to);
  if (!(from < to)) throw invalid('INVALID_RANGE', 'Khoảng thời gian không hợp lệ');
  const where: Prisma.ClassSessionWhereInput = {
    AND: [
      visibleSessions(actor),
      { startsAt: { gte: from, lte: to } },
      query.classId ? { classId: query.classId } : {},
      query.roomId ? { roomId: query.roomId } : {},
      query.teacherId ? { teacherId: query.teacherId } : {},
    ],
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.classSession.findMany({
      where,
      include,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      ...paging(query),
    }),
    ctx.prisma.classSession.count({ where }),
  ]);
  return { items: rows.map(item), total, page: query.page, pageSize: query.pageSize };
}

const OPEN = ['PLANNED', 'CONFIRMED'] as const;
const START_EARLY_MS = 60 * 60_000;

/** Moves a session, changes its room, or puts a substitute in. The session keeps its identity. */
export async function updateSession(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: {
    startsAt: string;
    endsAt: string;
    roomId: string;
    teacherId: string;
    reason: string;
    version: number;
  },
  meta: RequestMeta,
) {
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (!(startsAt < endsAt)) throw invalid('INVALID_RANGE', 'Giờ kết thúc phải sau giờ bắt đầu');
  try {
    await ctx.prisma.$transaction(async (tx) => {
      const before = await findSession(tx, actor, id);
      requireManage(actor, before.class.branchId);
      if (!OPEN.some((status) => status === before.status)) {
        throw conflict('INVALID_STATE', 'Buổi học này không đổi lịch được nữa');
      }
      const room = await tx.room.count({
        where: { id: input.roomId, branchId: before.class.branchId, active: true },
      });
      const teacher = await tx.user.count({
        where: {
          id: input.teacherId,
          disabledAt: null,
          grants: {
            some: {
              role: { in: ['TEACHER', 'TEACHING_ASSISTANT'] },
              branchId: before.class.branchId,
            },
          },
        },
      });
      if (!room) throw invalid('INVALID_ROOM', 'Phòng không thuộc cơ sở này hoặc đã ngừng');
      if (!teacher)
        throw invalid('INVALID_TEACHER', 'Giáo viên không thuộc cơ sở này hoặc đã ngừng');

      const found = await findConflict(
        tx,
        [{ startsAt, endsAt, roomId: input.roomId, teacherId: input.teacherId }],
        [id],
      );
      if (found) throw scheduleConflict([found]);
      const { count } = await tx.classSession.updateMany({
        where: { id, version: input.version, status: { in: [...OPEN] } },
        data: {
          startsAt,
          endsAt,
          roomId: input.roomId,
          teacherId: input.teacherId,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw stale();
      const moved =
        before.startsAt.getTime() !== startsAt.getTime() ||
        before.endsAt.getTime() !== endsAt.getTime();
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: moved ? 'session.rescheduled' : 'session.changed',
        objectType: 'session',
        objectId: id,
        branchId: before.class.branchId,
        data: {
          from: before.startsAt.toISOString(),
          to: startsAt.toISOString(),
          teacherChanged: before.teacherId !== input.teacherId,
          roomChanged: before.roomId !== input.roomId,
        },
      });
    });
  } catch (error) {
    return asScheduleConflict(error);
  }
  return item(await findSession(ctx.prisma, actor, id));
}

export type SessionStep = 'confirm' | 'start' | 'complete' | 'cancel';

const FROM = {
  confirm: ['PLANNED'],
  start: ['CONFIRMED'],
  complete: ['TEACHING'],
  cancel: ['PLANNED', 'CONFIRMED'],
} as const;
const TO = {
  confirm: 'CONFIRMED',
  start: 'TEACHING',
  complete: 'COMPLETED',
  cancel: 'CANCELLED',
} as const;

/** Moves a session along its lifecycle. Cancelling frees the room and teacher. */
export async function moveSession(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  step: SessionStep,
  meta: RequestMeta,
  reason?: string,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM class_sessions WHERE id = ${id}::uuid FOR UPDATE`;
    const session = await findSession(tx, actor, id);
    const manages = canManageBranch(actor, session.class.branchId);
    // Confirming and cancelling are the academic office's; starting and finishing the teacher's.
    if ((step === 'confirm' || step === 'cancel') && !manages) {
      throw forbidden('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    if (step === 'start' || step === 'complete') {
      const assigned = await isAssigned(tx, actor, session);
      if (!mayRecordAttendance(actor, session.class.branchId, assigned)) {
        throw forbidden('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
      }
    }
    const now = Date.now();
    // B1 (D-065): the academic office may close a session nobody started once it is over, as
    // long as attendance was taken; it then counts like any other completed session.
    const closingLate =
      step === 'complete' &&
      manages &&
      (OPEN as readonly string[]).includes(session.status) &&
      now > session.endsAt.getTime();
    if (!closingLate && !(FROM[step] as readonly string[]).includes(session.status)) {
      throw conflict('INVALID_STATE', 'Trạng thái buổi học không cho phép thao tác này');
    }
    if (closingLate) {
      const taken = await tx.attendance.count({
        where: { sessionId: id, status: { not: 'EXPECTED' } },
      });
      if (!taken) {
        throw conflict(
          'NO_ATTENDANCE',
          'Buổi chưa có điểm danh, cần điểm danh trước khi hoàn thành',
        );
      }
    }
    if (step === 'start') {
      if (now < session.startsAt.getTime() - START_EARLY_MS) {
        throw conflict('TOO_EARLY', 'Chưa đến giờ bắt đầu buổi học');
      }
      // Teachers may start late while they may still take attendance (to the end of the next
      // day); after that only the academic office can.
      if (!manages && now > attendanceWindowEnd(session.startsAt).getTime()) {
        throw conflict('TOO_LATE', 'Đã quá hạn bắt đầu buổi học, hãy liên hệ học vụ');
      }
    }
    if (step === 'cancel') {
      if (await tx.attendance.count({ where: { sessionId: id } })) {
        throw conflict('HAS_ATTENDANCE', 'Buổi đã có điểm danh, không hủy được');
      }
    }
    await tx.classSession.update({
      where: { id },
      data: {
        status: TO[step],
        version: { increment: 1 },
        ...(step === 'cancel' ? { cancelReason: reason } : {}),
      },
    });
    // The version taught is fixed the moment the session starts (or ends without having started).
    if (step === 'start' || step === 'complete') await pinLesson(tx, id);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: `session.${step === 'cancel' ? 'cancelled' : TO[step].toLowerCase()}`,
      objectType: 'session',
      objectId: id,
      branchId: session.class.branchId,
      ...(closingLate ? { data: { late: true, from: session.status } } : {}),
    });
  });
  return item(await findSession(ctx.prisma, actor, id));
}
