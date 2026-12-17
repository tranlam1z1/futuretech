import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';

const DAY = 24 * 3600_000;
const WINDOW_DAYS = 30;
/** D-051: two absences in thirty days. */
const RISK_ABSENCES = 2;
/** D-057, not confirmed by the centre: published scores under half, or two assignments skipped. */
const LOW_SCORE = 50;
const MISSED_ASSIGNMENTS = 2;
const SURVEY_DAYS = 180;

const percent = (part: number, whole: number) =>
  whole === 0 ? null : Math.round((part / whole) * 100);

/**
 * Pupils who may drop out (recent absences) and, per teacher, the attendance of their
 * sessions and how many were actually completed. Branch scope follows `reports:read`.
 */
export async function qualityReport(ctx: IdentityContext, actor: Actor) {
  const scope = requireScope(actor, 'reports:read');
  const branch = scope === 'all' ? {} : { branchId: { in: scope } };
  const now = new Date();
  const sessions = await ctx.prisma.classSession.findMany({
    where: {
      startsAt: { gte: new Date(now.getTime() - WINDOW_DAYS * DAY), lt: now },
      status: { not: 'CANCELLED' },
      class: branch,
    },
    include: {
      teacher: { select: { id: true, name: true } },
      class: { select: { name: true } },
      attendance: { include: { student: { select: { id: true, name: true } } } },
    },
    take: 5000,
  });

  const teachers = new Map<
    string,
    { name: string; sessions: number; completed: number; present: number; marked: number }
  >();
  const students = new Map<string, { name: string; absences: number; classes: Set<string> }>();
  for (const session of sessions) {
    const teacher = teachers.get(session.teacher.id) ?? {
      name: session.teacher.name,
      sessions: 0,
      completed: 0,
      present: 0,
      marked: 0,
    };
    teacher.sessions += 1;
    if (session.status === 'COMPLETED') teacher.completed += 1;
    for (const a of session.attendance) {
      if (a.status === 'EXPECTED') continue;
      teacher.marked += 1;
      if (a.status === 'PRESENT' || a.status === 'LATE') {
        teacher.present += 1;
        continue;
      }
      const student = students.get(a.student.id) ?? {
        name: a.student.name,
        absences: 0,
        classes: new Set<string>(),
      };
      student.absences += 1;
      student.classes.add(session.class.name);
      students.set(a.student.id, student);
    }
    teachers.set(session.teacher.id, teacher);
  }
  const since = new Date(now.getTime() - WINDOW_DAYS * DAY);
  const [graded, due, surveys] = await Promise.all([
    ctx.prisma.submission.findMany({
      where: { publishedAt: { gte: since }, score: { not: null }, assignment: { class: branch } },
      select: {
        assignmentId: true,
        score: true,
        assignment: { select: { maxScore: true } },
        enrollment: { select: { studentId: true, student: { select: { name: true } } } },
      },
      take: 10_000,
    }),
    ctx.prisma.assignment.findMany({
      where: {
        status: { in: ['PUBLISHED', 'CLOSED'] },
        dueAt: { gte: since, lt: now },
        class: branch,
      },
      select: {
        dueAt: true,
        submissions: { where: { submittedAt: { not: null } }, select: { enrollmentId: true } },
        class: {
          select: {
            enrollments: {
              where: { status: 'ACTIVE' },
              select: { id: true, startedAt: true, student: { select: { id: true, name: true } } },
            },
          },
        },
      },
      take: 2000,
    }),
    ctx.prisma.surveyResponse.findMany({
      where: { ...branch, createdAt: { gte: new Date(now.getTime() - SURVEY_DAYS * DAY) } },
      select: { studentId: true, rating: true },
      take: 5000,
    }),
  ]);

  // The best attempt of each assignment counts.
  const best = new Map<string, { studentId: string; name: string; percent: number }>();
  for (const s of graded) {
    if (s.assignment.maxScore <= 0) continue;
    const key = `${s.enrollment.studentId}:${s.assignmentId}`;
    const value = (s.score! / s.assignment.maxScore) * 100;
    if (value <= (best.get(key)?.percent ?? -1)) continue;
    best.set(key, {
      studentId: s.enrollment.studentId,
      name: s.enrollment.student.name,
      percent: value,
    });
  }
  const scores = new Map<string, { name: string; sum: number; count: number }>();
  for (const b of best.values()) {
    const found = scores.get(b.studentId) ?? { name: b.name, sum: 0, count: 0 };
    found.sum += b.percent;
    found.count += 1;
    scores.set(b.studentId, found);
  }

  const missed = new Map<string, { name: string; missed: number }>();
  for (const assignment of due) {
    const done = new Set(assignment.submissions.map((s) => s.enrollmentId));
    for (const e of assignment.class.enrollments) {
      if (done.has(e.id) || e.startedAt > assignment.dueAt!) continue;
      const found = missed.get(e.student.id) ?? { name: e.student.name, missed: 0 };
      found.missed += 1;
      missed.set(e.student.id, found);
    }
  }

  // A survey is about the centre, not one teacher: it counts for every teacher of that pupil.
  const taught = await ctx.prisma.enrollment.findMany({
    where: {
      studentId: { in: surveys.map((s) => s.studentId) },
      status: { in: ['ACTIVE', 'COMPLETED'] },
      class: branch,
    },
    select: { studentId: true, class: { select: { teacherId: true } } },
  });
  const ratings = new Map<string, number[]>();
  for (const survey of surveys) {
    const teacherIds = new Set(
      taught.filter((t) => t.studentId === survey.studentId).map((t) => t.class.teacherId),
    );
    for (const id of teacherIds) ratings.set(id, [...(ratings.get(id) ?? []), survey.rating]);
  }

  return {
    lowScores: [...scores.values()]
      .map((s) => ({ name: s.name, average: Math.round(s.sum / s.count) }))
      .filter((s) => s.average < LOW_SCORE)
      .sort((a, b) => a.average - b.average),
    inactive: [...missed.values()]
      .filter((s) => s.missed >= MISSED_ASSIGNMENTS)
      .sort((a, b) => b.missed - a.missed),
    days: WINDOW_DAYS,
    atRisk: [...students.values()]
      .filter((s) => s.absences >= RISK_ABSENCES)
      .map((s) => ({ name: s.name, absences: s.absences, classes: [...s.classes] }))
      .sort((a, b) => b.absences - a.absences),
    teachers: [...teachers]
      .map(([id, t]) => ({
        satisfaction: ratings.has(id)
          ? Math.round(
              (ratings.get(id)!.reduce((a, b) => a + b, 0) / ratings.get(id)!.length) * 10,
            ) / 10
          : null,
        surveys: ratings.get(id)?.length ?? 0,
        name: t.name,
        sessions: t.sessions,
        completedRate: percent(t.completed, t.sessions),
        attendanceRate: percent(t.present, t.marked),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
