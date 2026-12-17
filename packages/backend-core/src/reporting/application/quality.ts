import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';

const DAY = 24 * 3600_000;
const WINDOW_DAYS = 30;
/** D-051: two absences in thirty days. */
const RISK_ABSENCES = 2;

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
  return {
    days: WINDOW_DAYS,
    atRisk: [...students.values()]
      .filter((s) => s.absences >= RISK_ABSENCES)
      .map((s) => ({ name: s.name, absences: s.absences, classes: [...s.classes] }))
      .sort((a, b) => b.absences - a.absences),
    teachers: [...teachers.values()]
      .map((t) => ({
        name: t.name,
        sessions: t.sessions,
        completedRate: percent(t.completed, t.sessions),
        attendanceRate: percent(t.present, t.marked),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
