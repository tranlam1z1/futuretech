import { activeHosts } from '../../teaching/application/hosts.js';
import { isAllowed } from '../../teaching/domain/hosts.js';
import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { type Page, paging } from '../../identity/application/users.js';
import { generateSessions, type Rule, rulesProblem, sessionTimes } from '../domain/schedule.js';
import {
  canManageBranch,
  lockClasses,
  conflict,
  forbidden,
  invalid,
  notFound,
  requireManage,
  stale,
  visibleClasses,
} from './access.js';
import { asScheduleConflict, findConflict, scheduleConflict, type Slot } from './scheduling.js';

const SEATS: Array<'PENDING' | 'ACTIVE'> = ['PENDING', 'ACTIVE'];

export interface ClassInput {
  branchId: string;
  courseId: string;
  code: string;
  name: string;
  capacity: number;
  teacherId: string;
  assistantIds: string[];
  startDate: string;
  sessions: number;
  rules: Rule[];
}

/** An active teacher or assistant who is granted for this branch. */
async function checkStaff(db: Db, branchId: string, teacherId: string, assistantIds: string[]) {
  const wanted = [...new Set([teacherId, ...assistantIds])];
  const people = await db.user.findMany({
    where: {
      id: { in: wanted },
      disabledAt: null,
      grants: { some: { role: { in: ['TEACHER', 'TEACHING_ASSISTANT'] }, branchId } },
    },
    include: { grants: true },
  });
  const teacher = people.find((p) => p.id === teacherId);
  if (!teacher?.grants.some((g) => g.role === 'TEACHER' && g.branchId === branchId)) {
    throw invalid('INVALID_TEACHER', 'Giáo viên không thuộc cơ sở này hoặc đã ngừng');
  }
  if (people.length !== wanted.length) {
    throw invalid('INVALID_TEACHER', 'Trợ giảng không thuộc cơ sở này hoặc đã ngừng');
  }
}

async function checkRooms(db: Db, branchId: string, roomIds: string[]) {
  const ids = [...new Set(roomIds)];
  if (
    (await db.room.count({ where: { id: { in: ids }, branchId, active: true } })) !== ids.length
  ) {
    throw invalid('INVALID_ROOM', 'Phòng không thuộc cơ sở này hoặc đã ngừng');
  }
}

export async function createClass(
  ctx: IdentityContext,
  actor: Actor,
  input: ClassInput,
  meta: RequestMeta,
) {
  if (!canManageBranch(actor, input.branchId)) {
    throw forbidden('FORBIDDEN', 'Bạn không quản lý cơ sở này');
  }
  const problem = rulesProblem(input.rules);
  if (problem) throw invalid('INVALID_RULES', problem);

  const planned = generateSessions({
    startDate: input.startDate,
    count: input.sessions,
    rules: input.rules,
  });
  const slots: Slot[] = planned.map((p) => ({
    ...sessionTimes(p.date, p.start, p.end),
    roomId: p.roomId,
    teacherId: input.teacherId,
  }));
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      if (!(await tx.course.count({ where: { id: input.courseId, active: true } }))) {
        throw invalid('INVALID_COURSE', 'Khóa học không tồn tại hoặc đã ngừng');
      }
      await checkStaff(tx, input.branchId, input.teacherId, input.assistantIds);
      await checkRooms(
        tx,
        input.branchId,
        input.rules.map((r) => r.roomId),
      );
      const found = await findConflict(tx, slots);
      if (found) throw scheduleConflict([found]);

      const klass = await tx.schoolClass.create({
        data: {
          branchId: input.branchId,
          courseId: input.courseId,
          code: input.code,
          name: input.name,
          capacity: input.capacity,
          teacherId: input.teacherId,
          startDate: new Date(`${input.startDate}T00:00:00Z`),
          assistants: { create: input.assistantIds.map((userId) => ({ userId })) },
        },
      });
      await tx.classSession.createMany({
        data: slots.map((slot, index) => ({ ...slot, classId: klass.id, number: index + 1 })),
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'class.created',
        objectType: 'class',
        objectId: klass.id,
        branchId: klass.branchId,
        data: { sessions: slots.length },
      });
      return { id: klass.id, code: klass.code };
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      throw conflict('DUPLICATE_CODE', 'Mã lớp đã được dùng');
    }
    return asScheduleConflict(error);
  }
}

const seatCounts = async (db: Db, classIds: string[]) => {
  const rows = await db.enrollment.groupBy({
    by: ['classId'],
    where: { classId: { in: classIds }, status: { in: SEATS } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.classId, r._count._all]));
};

export async function listClasses(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & { search?: string },
) {
  const where: Prisma.SchoolClassWhereInput = {
    AND: [
      visibleClasses(actor),
      query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { code: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {},
    ],
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.schoolClass.findMany({
      where,
      include: { course: true, teacher: true },
      orderBy: [{ code: 'asc' }],
      ...paging(query),
    }),
    ctx.prisma.schoolClass.count({ where }),
  ]);
  const seats = await seatCounts(
    ctx.prisma,
    rows.map((r) => r.id),
  );
  return {
    items: rows.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      branchId: c.branchId,
      courseId: c.courseId,
      courseName: c.course.name,
      teacherName: c.teacher.name,
      capacity: c.capacity,
      seatsTaken: seats.get(c.id) ?? 0,
      active: c.active,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function findClass(db: Db, actor: Actor, id: string) {
  const klass = await db.schoolClass.findFirst({
    where: { AND: [{ id }, visibleClasses(actor)] },
  });
  if (!klass) throw notFound();
  return klass;
}

export async function getClass(ctx: IdentityContext, actor: Actor, id: string) {
  const visible = await findClass(ctx.prisma, actor, id);
  const klass = await ctx.prisma.schoolClass.findUniqueOrThrow({
    where: { id: visible.id },
    include: {
      course: true,
      teacher: true,
      assistants: { include: { user: true } },
      sessions: {
        orderBy: { number: 'asc' },
        include: { room: true, teacher: true, lesson: { include: { lesson: true } } },
      },
      enrollments: { include: { student: true }, orderBy: { startedAt: 'asc' } },
    },
  });
  const manages = canManageBranch(actor, klass.branchId);
  const seats = klass.enrollments.filter((e) => e.status === 'PENDING' || e.status === 'ACTIVE');
  return {
    id: klass.id,
    code: klass.code,
    name: klass.name,
    branchId: klass.branchId,
    courseId: klass.courseId,
    courseName: klass.course.name,
    teacherName: klass.teacher.name,
    capacity: klass.capacity,
    seatsTaken: seats.length,
    active: klass.active,
    version: klass.version,
    startDate: klass.startDate.toISOString().slice(0, 10),
    teacher: { id: klass.teacher.id, name: klass.teacher.name },
    assistants: klass.assistants.map((a) => ({ id: a.user.id, name: a.user.name })),
    sessions: klass.sessions.map((s) => ({
      ...sessionItem(klass, s),
      lessonTitle: s.lesson?.lesson.title ?? null,
    })),
    // A teacher needs the students in the room, not why others left or what was overridden.
    enrollments: klass.enrollments
      .filter((e) => manages || e.status === 'ACTIVE')
      .map((e) => ({
        id: e.id,
        studentId: e.studentId,
        studentName: e.student.name,
        studentCode: `HV-${String(e.student.number).padStart(6, '0')}`,
        classId: e.classId,
        status: e.status,
        overrides: manages ? e.overrides : [],
        reason: manages ? e.reason : null,
      })),
    meetingUrl: klass.meetingUrl,
    canManage: manages,
  };
}

export function sessionItem(
  klass: { id: string; name: string; code: string; meetingUrl?: string | null },
  s: {
    id: string;
    number: number;
    startsAt: Date;
    endsAt: Date;
    roomId: string;
    teacherId: string;
    status: 'PLANNED' | 'CONFIRMED' | 'TEACHING' | 'COMPLETED' | 'CANCELLED';
    version: number;
    room: { name: string };
    teacher: { name: string };
  },
) {
  return {
    id: s.id,
    classId: klass.id,
    className: klass.name,
    classCode: klass.code,
    number: s.number,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
    roomId: s.roomId,
    roomName: s.room.name,
    teacherId: s.teacherId,
    teacherName: s.teacher.name,
    status: s.status,
    version: s.version,
    meetingUrl: klass.meetingUrl ?? null,
  };
}

export async function updateClass(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: {
    name: string;
    capacity: number;
    active: boolean;
    version: number;
    meetingUrl?: string | null;
  },
  meta: RequestMeta,
) {
  // Children follow this link, so it must be on the same allowlist as lesson links.
  if (input.meetingUrl && !isAllowed(input.meetingUrl, await activeHosts(ctx.prisma))) {
    throw conflict('HOST_NOT_ALLOWED', 'Tên miền của liên kết chưa được quản trị viên duyệt');
  }
  await ctx.prisma.$transaction(async (tx) => {
    await lockClasses(tx, id); // an enrolment in flight has read the old capacity
    const klass = await findClass(tx, actor, id);
    requireManage(actor, klass.branchId);
    // Shrinking below the seats already taken would strand enrolled students.
    const taken = await tx.enrollment.count({ where: { classId: id, status: { in: SEATS } } });
    if (input.capacity < taken) {
      throw conflict('CAPACITY_BELOW_ENROLLED', 'Sĩ số nhỏ hơn số học viên đang học');
    }
    const { count } = await tx.schoolClass.updateMany({
      where: { id, version: input.version },
      data: { ...input, version: { increment: 1 } },
    });
    if (count === 0) throw stale();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'class.updated',
      objectType: 'class',
      objectId: id,
      branchId: klass.branchId,
    });
  });
  return getClass(ctx, actor, id);
}

/** Moves the main teacher and assistants. Sessions still ahead follow the new main teacher. */
export async function setClassTeachers(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { teacherId: string; assistantIds: string[] },
  meta: RequestMeta,
) {
  try {
    await ctx.prisma.$transaction(async (tx) => {
      await lockClasses(tx, id);
      const klass = await findClass(tx, actor, id);
      requireManage(actor, klass.branchId);
      await checkStaff(tx, klass.branchId, input.teacherId, input.assistantIds);

      if (input.teacherId !== klass.teacherId) {
        const ahead = await tx.classSession.findMany({
          where: {
            classId: id,
            teacherId: klass.teacherId,
            startsAt: { gt: new Date() },
            // A session started early is still ahead: its teacher is being replaced too.
            status: { in: ['PLANNED', 'CONFIRMED', 'TEACHING'] },
          },
        });
        const found = await findConflict(
          tx,
          ahead.map((s) => ({ ...s, teacherId: input.teacherId })),
          ahead.map((s) => s.id), // moving a session does not clash with itself
        );
        if (found) throw scheduleConflict([found]);
        // Only the sessions read above and still with the old teacher: a substitute set
        // meanwhile stays.
        const { count } = await tx.classSession.updateMany({
          where: { id: { in: ahead.map((s) => s.id) }, teacherId: klass.teacherId },
          data: { teacherId: input.teacherId, version: { increment: 1 } },
        });
        if (count !== ahead.length) throw stale();
      }
      await tx.schoolClass.update({
        where: { id },
        data: { teacherId: input.teacherId, version: { increment: 1 } },
      });
      await tx.classAssistant.deleteMany({ where: { classId: id } });
      await tx.classAssistant.createMany({
        data: [...new Set(input.assistantIds)].map((userId) => ({ classId: id, userId })),
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'class.teachers_changed',
        objectType: 'class',
        objectId: id,
        branchId: klass.branchId,
      });
    });
  } catch (error) {
    return asScheduleConflict(error);
  }
  return getClass(ctx, actor, id);
}

/** An extra session outside the weekly rules. Tuition and purchased sessions do not change. */
export async function addSession(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  input: { startsAt: string; endsAt: string; roomId: string; teacherId: string },
  meta: RequestMeta,
) {
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (!(startsAt < endsAt)) throw invalid('INVALID_RANGE', 'Giờ kết thúc phải sau giờ bắt đầu');
  if (startsAt.getTime() <= Date.now()) {
    throw invalid('INVALID_RANGE', 'Buổi bổ sung phải ở tương lai');
  }
  try {
    await ctx.prisma.$transaction(async (tx) => {
      await lockClasses(tx, classId); // the next session number is read below
      const klass = await findClass(tx, actor, classId);
      requireManage(actor, klass.branchId);
      if (!klass.active) throw conflict('CLASS_INACTIVE', 'Lớp đã ngừng');
      await checkRooms(tx, klass.branchId, [input.roomId]);
      const teacher = await tx.user.count({
        where: {
          id: input.teacherId,
          disabledAt: null,
          grants: {
            some: { role: { in: ['TEACHER', 'TEACHING_ASSISTANT'] }, branchId: klass.branchId },
          },
        },
      });
      if (!teacher)
        throw invalid('INVALID_TEACHER', 'Giáo viên không thuộc cơ sở này hoặc đã ngừng');
      const slot = { startsAt, endsAt, roomId: input.roomId, teacherId: input.teacherId };
      const found = await findConflict(tx, [slot]);
      if (found) throw scheduleConflict([found]);
      const last = await tx.classSession.aggregate({
        where: { classId },
        _max: { number: true },
      });
      const session = await tx.classSession.create({
        data: { ...slot, classId, number: (last._max.number ?? 0) + 1 },
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'session.added',
        objectType: 'session',
        objectId: session.id,
        branchId: klass.branchId,
      });
    });
  } catch (error) {
    return asScheduleConflict(error);
  }
  return getClass(ctx, actor, classId);
}
