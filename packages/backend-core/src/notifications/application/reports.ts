import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { canManageBranch } from '../../academic/application/access.js';
import { invalid, notFound } from '../../assessment/application/access.js';
import { notifyStudents } from './notify.js';

export interface ReportInput {
  summary: string;
  comments: { studentId: string; comment: string | null }[];
}

/** The class's main teacher, the session's own teacher, or the academic office of the branch. */
async function findSessionForReport(db: Db, actor: Actor, id: string) {
  const session = await db.classSession.findUnique({ where: { id }, include: { class: true } });
  if (!session) throw notFound();
  const branchId = session.class.branchId;
  const teaches =
    (session.teacherId === actor.userId || session.class.teacherId === actor.userId) &&
    actor.grants.some((g) => g.role === 'TEACHER' && g.branchId === branchId);
  if (!canManageBranch(actor, branchId) && !teaches) throw notFound();
  return session;
}

/** Publishes the session report for the listed students (all enrolled ones if the list is empty). */
export async function publishReport(
  ctx: IdentityContext,
  actor: Actor,
  sessionId: string,
  input: ReportInput,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const session = await findSessionForReport(tx, actor, sessionId);
    if (session.status !== 'TEACHING' && session.status !== 'COMPLETED') {
      throw invalid('NOT_STARTED', 'Chỉ gửi báo cáo cho buổi đã bắt đầu');
    }
    const enrolled = await tx.enrollment.findMany({
      where: { classId: session.classId, status: { in: ['ACTIVE', 'COMPLETED'] } },
      select: { studentId: true },
    });
    const allowed = new Set(enrolled.map((e) => e.studentId));
    const comments = new Map(input.comments.map((c) => [c.studentId, c.comment]));
    if ([...comments.keys()].some((id) => !allowed.has(id))) {
      throw invalid('NOT_ENROLLED', 'Có học viên không thuộc lớp này');
    }
    const ids = [...allowed];
    for (const studentId of ids) {
      const data = {
        summary: input.summary,
        comment: comments.get(studentId) ?? null,
        authorId: actor.userId,
      };
      await tx.learningReport.upsert({
        where: { sessionId_studentId: { sessionId, studentId } },
        create: { sessionId, studentId, ...data },
        update: { ...data, publishedAt: new Date() },
      });
    }
    const notified = await notifyStudents(tx, ids, {
      kind: 'REPORT_PUBLISHED',
      title: `Báo cáo buổi ${session.number} của ${session.class.name}`,
      body: input.summary.slice(0, 200),
      dedupeKey: () => `report:${sessionId}`,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'report.published',
      objectType: 'session',
      objectId: sessionId,
      branchId: session.class.branchId,
      data: { students: ids.length, notified },
    });
    return { students: ids.length, notified };
  });
}

export async function sessionReports(ctx: IdentityContext, actor: Actor, sessionId: string) {
  await findSessionForReport(ctx.prisma, actor, sessionId);
  const rows = await ctx.prisma.learningReport.findMany({
    where: { sessionId },
    include: { student: { select: { name: true } } },
    orderBy: { student: { name: 'asc' } },
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.student.name,
      summary: r.summary,
      comment: r.comment,
      publishedAt: r.publishedAt.toISOString(),
    })),
  };
}
