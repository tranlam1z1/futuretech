import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { ownClasses, ownSessions } from '../../academic/application/access.js';
import { sessionItem } from '../../academic/application/classes.js';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const VN_OFFSET = 7 * HOUR;
/** Pending D-051: what counts as a student who needs support. */
const SUPPORT_DAYS = 30;
const SUPPORT_ABSENCES = 2;

const include = { class: true, room: true, teacher: true } as const;

/** What a teacher needs to see on opening the app: only what exists today. */
export async function teacherDashboard(ctx: IdentityContext, actor: Actor) {
  const now = Date.now();
  const localDay = Math.floor((now + VN_OFFSET) / DAY) * DAY - VN_OFFSET; // 00:00 in Vietnam
  const mine = ownSessions(actor);
  const live = { status: { not: 'CANCELLED' as const } };

  const [today, ended, soon, classes] = await Promise.all([
    ctx.prisma.classSession.findMany({
      where: {
        AND: [mine, { startsAt: { gte: new Date(localDay), lt: new Date(localDay + DAY) } }],
      },
      include,
      orderBy: { startsAt: 'asc' },
    }),
    ctx.prisma.classSession.findMany({
      where: {
        AND: [mine, live, { endsAt: { lt: new Date(now), gte: new Date(now - 2 * DAY) } }],
      },
      include,
      orderBy: { startsAt: 'desc' },
    }),
    ctx.prisma.classSession.findMany({
      where: {
        AND: [
          mine,
          { status: { in: ['PLANNED', 'CONFIRMED'] } },
          { startsAt: { gte: new Date(now), lt: new Date(now + 3 * DAY) } },
          { lesson: null },
        ],
      },
      include,
      orderBy: { startsAt: 'asc' },
    }),
    ctx.prisma.schoolClass.findMany({
      where: { AND: [ownClasses(actor), { active: true }] },
      include: { course: true },
      orderBy: { code: 'asc' },
    }),
  ]);

  // Waiting for attendance: fewer records than students in the class.
  const marked = await ctx.prisma.attendance.groupBy({
    by: ['sessionId'],
    where: { sessionId: { in: ended.map((s) => s.id) } },
    _count: { _all: true },
  });
  const done = new Map(marked.map((m) => [m.sessionId, m._count._all]));
  const seats = await ctx.prisma.enrollment.groupBy({
    by: ['classId'],
    where: { classId: { in: [...new Set(ended.map((s) => s.classId))] }, status: 'ACTIVE' },
    _count: { _all: true },
  });
  const enrolled = new Map(seats.map((s) => [s.classId, s._count._all]));
  const pending = ended.filter((s) => (done.get(s.id) ?? 0) < (enrolled.get(s.classId) ?? 0));

  const taking = await ctx.prisma.enrollment.groupBy({
    by: ['classId'],
    where: { classId: { in: classes.map((c) => c.id) }, status: { in: ['PENDING', 'ACTIVE'] } },
    _count: { _all: true },
  });
  const taken = new Map(taking.map((t) => [t.classId, t._count._all]));
  const [unfinished, waiting, absent] = await Promise.all([
    ctx.prisma.classSession.findMany({
      where: { AND: [mine, { status: 'TEACHING', endsAt: { lt: new Date(now) } }] },
      include,
      orderBy: { startsAt: 'asc' },
      take: 50,
    }),
    // Grading belongs to the main teacher of a class, not to assistants.
    ctx.prisma.assignment.findMany({
      where: {
        class: { AND: [ownClasses(actor), { teacherId: actor.userId }] },
        submissions: { some: { status: 'SUBMITTED' } },
      },
      select: {
        id: true,
        title: true,
        class: { select: { name: true } },
        _count: { select: { submissions: { where: { status: 'SUBMITTED' } } } },
      },
      orderBy: { dueAt: 'asc' },
      take: 50,
    }),
    ctx.prisma.attendance.findMany({
      where: {
        status: { in: ['ABSENT_EXCUSED', 'ABSENT_UNEXCUSED'] },
        session: {
          class: ownClasses(actor),
          startsAt: { gte: new Date(now - SUPPORT_DAYS * DAY) },
        },
        enrollment: { status: 'ACTIVE' },
      },
      select: {
        studentId: true,
        student: { select: { name: true } },
        session: { select: { classId: true, class: { select: { name: true } } } },
      },
    }),
  ]);
  const absences = new Map<
    string,
    { studentId: string; name: string; classId: string; className: string; absences: number }
  >();
  for (const a of absent) {
    const key = `${a.session.classId}:${a.studentId}`;
    absences.set(key, {
      studentId: a.studentId,
      name: a.student.name,
      classId: a.session.classId,
      className: a.session.class.name,
      absences: (absences.get(key)?.absences ?? 0) + 1,
    });
  }
  return {
    unfinished: unfinished.map((s) => sessionItem(s.class, s)),
    toGrade: waiting.map((a) => ({
      assignmentId: a.id,
      title: a.title,
      className: a.class.name,
      waiting: a._count.submissions,
    })),
    needSupport: [...absences.values()]
      .filter((s) => s.absences >= SUPPORT_ABSENCES)
      .sort((a, b) => b.absences - a.absences),
    today: today.map((s) => sessionItem(s.class, s)),
    pendingAttendance: pending.map((s) => sessionItem(s.class, s)),
    withoutLesson: soon.map((s) => sessionItem(s.class, s)),
    classes: classes.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      courseName: c.course.name,
      seatsTaken: taken.get(c.id) ?? 0,
      capacity: c.capacity,
    })),
  };
}
