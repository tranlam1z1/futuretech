import { notFound } from '../../academic/application/access.js';
import type { Db, IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';

/** What a family sees: attendance and published reports. Never the teacher's private note. */
export async function progressOf(db: Db, studentId: string) {
  const [attendance, reports] = await Promise.all([
    db.attendance.findMany({
      where: { studentId },
      include: { session: { include: { class: { select: { name: true } } } } },
      orderBy: { session: { startsAt: 'desc' } },
      take: 100,
    }),
    db.learningReport.findMany({
      where: { studentId },
      include: { session: { include: { class: { select: { name: true } } } } },
      orderBy: { publishedAt: 'desc' },
      take: 50,
    }),
  ]);
  const counted = attendance.filter((a) => a.status !== 'EXPECTED');
  return {
    attendance: {
      total: counted.length,
      present: counted.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length,
      items: attendance.map((a) => ({
        id: a.id,
        className: a.session.class.name,
        sessionNumber: a.session.number,
        startsAt: a.session.startsAt.toISOString(),
        status: a.status,
      })),
    },
    reports: reports.map((r) => ({
      id: r.id,
      className: r.session.class.name,
      sessionNumber: r.session.number,
      summary: r.summary,
      comment: r.comment,
      publishedAt: r.publishedAt.toISOString(),
    })),
  };
}

export async function ownStudentId(ctx: IdentityContext, actor: Actor): Promise<string> {
  const student = await ctx.prisma.student.findFirst({
    where: { userId: actor.userId, active: true },
    select: { id: true },
  });
  if (!student) throw notFound();
  return student.id;
}
