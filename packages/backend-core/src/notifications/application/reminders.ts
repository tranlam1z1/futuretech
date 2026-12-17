import { createPrismaClient, type PrismaClient } from '@futuretech/database';
import { runWorkflows } from '../../crm/application/growth.js';
import { deliverWebhooks } from '../../integrations/application/developer.js';
import { publishDue } from '../../cms/application/publishing.js';
import { notifyStudents } from './notify.js';

const HOUR = 3600_000;
const DEBT_DAYS_AHEAD = 3;
const LIMIT = 1000;

const vietnamTime = (date: Date) =>
  date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** Classes starting within 24 hours, to the pupils and their verified parents. */
async function classReminders(prisma: PrismaClient, now: Date) {
  const sessions = await prisma.classSession.findMany({
    where: {
      status: { in: ['PLANNED', 'CONFIRMED'] },
      startsAt: { gt: now, lte: new Date(now.getTime() + 24 * HOUR) },
    },
    include: {
      class: {
        include: { enrollments: { where: { status: 'ACTIVE' }, select: { studentId: true } } },
      },
    },
    take: LIMIT,
  });
  let sent = 0;
  for (const s of sessions) {
    sent += await notifyStudents(
      prisma,
      s.class.enrollments.map((e) => e.studentId),
      {
        kind: 'REMINDER',
        title: `Nhắc lịch học: ${s.class.name}`,
        body: `Buổi ${s.number} bắt đầu lúc ${vietnamTime(s.startsAt)}.`,
        // A moved session is a new time, so it is announced again.
        dedupeKey: (studentId) => `session:${s.id}:${s.startsAt.getTime()}:${studentId}`,
      },
    );
  }
  return sent;
}

/** Instalments due soon or past due and not fully paid. One notice per instalment and state. */
async function debtReminders(prisma: PrismaClient, now: Date) {
  const today = isoDay(new Date(now.getTime() + 7 * HOUR));
  const horizon = new Date(`${today}T00:00:00Z`);
  horizon.setUTCDate(horizon.getUTCDate() + DEBT_DAYS_AHEAD);
  const rows = await prisma.receivable.findMany({
    where: { dueDate: { lte: horizon }, contract: { status: 'CONFIRMED' } },
    include: { payments: true, contract: { select: { studentId: true, number: true } } },
    orderBy: { dueDate: 'desc' },
    take: LIMIT * 5,
  });
  let sent = 0;
  for (const r of rows) {
    const paid = r.payments.reduce((n, p) => n + (p.kind === 'PAYMENT' ? p.amount : -p.amount), 0);
    const owed = r.amount - paid;
    if (owed <= 0) continue;
    const due = isoDay(r.dueDate);
    const late = due < today;
    sent += await notifyStudents(prisma, [r.contract.studentId], {
      kind: 'REMINDER',
      title: late ? 'Học phí quá hạn' : 'Học phí sắp đến hạn',
      body: `Hợp đồng #${r.contract.number}, đợt ${r.seq}: còn ${owed.toLocaleString('vi-VN')} đ, hạn ${due}.`,
      dedupeKey: (studentId) => `debt:${r.id}:${late ? 'late' : 'due'}:${studentId}`,
    });
  }
  return sent;
}

/** Overdue tasks, untouched leads and tomorrow's trial classes, to the lead's owner. */
async function staffReminders(prisma: PrismaClient, now: Date) {
  const [tasks, leads, trials] = await Promise.all([
    prisma.leadTask.findMany({
      where: { doneAt: null, dueAt: { lt: now } },
      orderBy: { dueAt: 'desc' },
      take: LIMIT,
    }),
    prisma.lead.findMany({
      where: {
        stage: 'NEW',
        mergedIntoId: null,
        assigneeId: { not: null },
        createdAt: { lt: new Date(now.getTime() - 24 * HOUR) },
      },
      select: { id: true, number: true, assigneeId: true },
      orderBy: { createdAt: 'desc' },
      take: LIMIT,
    }),
    prisma.leadTrial.findMany({
      where: {
        status: 'SCHEDULED',
        session: { startsAt: { gt: now, lte: new Date(now.getTime() + 24 * HOUR) } },
        lead: { mergedIntoId: null, assigneeId: { not: null } },
      },
      include: {
        lead: { select: { number: true, assigneeId: true } },
        session: { select: { startsAt: true } },
      },
      take: LIMIT,
    }),
  ]);
  const data = [
    ...trials.map((t) => ({
      userId: t.lead.assigneeId!,
      kind: 'REMINDER' as const,
      title: 'Lịch học thử sắp tới',
      body: `Lead #${t.lead.number} học thử lúc ${vietnamTime(t.session.startsAt)}. Nhắc gia đình.`,
      dedupeKey: `trial:${t.id}:${t.session.startsAt.getTime()}`,
    })),
    ...tasks.map((t) => ({
      userId: t.assigneeId,
      kind: 'REMINDER' as const,
      title: 'Việc quá hạn',
      body: t.title,
      dedupeKey: `task:${t.id}:${t.dueAt.getTime()}`,
    })),
    ...leads.map((l) => ({
      userId: l.assigneeId!,
      kind: 'REMINDER' as const,
      title: 'Lead chưa được liên hệ',
      body: `Lead #${l.number} đã chờ quá 24 giờ.`,
      dedupeKey: `lead-stale:${l.id}`,
    })),
  ];
  if (data.length === 0) return 0;
  return (await prisma.notification.createMany({ data, skipDuplicates: true })).count;
}

/**
 * Follow-up scripts for the lead's owner: after a trial class, and to invite a finished pupil
 * to the next course. Each fires once. Messages to families wait for a channel (Q08).
 */
async function followUps(prisma: PrismaClient, now: Date) {
  const week = new Date(now.getTime() - 7 * 24 * HOUR);
  const [trials, finished] = await Promise.all([
    prisma.leadTrial.findMany({
      where: {
        status: { in: ['ATTENDED', 'NO_SHOW'] },
        session: { startsAt: { gt: week, lte: now } },
        lead: {
          mergedIntoId: null,
          assigneeId: { not: null },
          stage: { notIn: ['REGISTERED', 'ENROLLED', 'LOST'] },
        },
      },
      include: { lead: { select: { number: true, assigneeId: true } } },
      take: LIMIT,
    }),
    prisma.enrollment.findMany({
      where: { status: 'COMPLETED', endedAt: { gt: week } },
      select: { id: true, studentId: true, class: { select: { name: true } } },
      take: LIMIT,
    }),
  ]);
  const owners = await prisma.lead.findMany({
    where: {
      studentId: { in: finished.map((e) => e.studentId) },
      mergedIntoId: null,
      assigneeId: { not: null },
    },
    select: { number: true, studentId: true, assigneeId: true },
  });
  const data = [
    ...trials.map((t) => ({
      userId: t.lead.assigneeId!,
      kind: 'REMINDER' as const,
      title: t.status === 'ATTENDED' ? 'Hỏi ý kiến sau học thử' : 'Gọi đặt lại lịch học thử',
      body: `Lead #${t.lead.number}`,
      dedupeKey: `trial-after:${t.id}:${t.status}`,
    })),
    ...finished.flatMap((e) =>
      owners
        .filter((l) => l.studentId === e.studentId)
        .map((l) => ({
          userId: l.assigneeId!,
          kind: 'REMINDER' as const,
          title: 'Mời tái đăng ký',
          body: `Lead #${l.number} đã xong lớp ${e.class.name}.`,
          dedupeKey: `reenroll:${e.id}`,
        })),
    ),
  ];
  if (data.length === 0) return 0;
  return (await prisma.notification.createMany({ data, skipDuplicates: true })).count;
}

/** A survey invitation when a course is finished, and a greeting on a pupil's birthday. */
async function careNotices(prisma: PrismaClient, now: Date) {
  const vietnam = new Date(now.getTime() + 7 * HOUR);
  const [finished, born] = await Promise.all([
    prisma.enrollment.findMany({
      where: { status: 'COMPLETED', endedAt: { gt: new Date(now.getTime() - 7 * 24 * HOUR) } },
      select: { id: true, studentId: true, class: { select: { name: true } } },
      take: LIMIT,
    }),
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM students
      WHERE active
        AND EXTRACT(MONTH FROM birth_date) = ${vietnam.getUTCMonth() + 1}
        AND EXTRACT(DAY FROM birth_date) = ${vietnam.getUTCDate()}`,
  ]);
  let sent = 0;
  for (const e of finished) {
    sent += await notifyStudents(prisma, [e.studentId], {
      kind: 'REMINDER',
      title: 'Mời đánh giá khóa học',
      body: `Lớp ${e.class.name} đã kết thúc. Phụ huynh có thể đánh giá và đăng ký học tiếp trên cổng phụ huynh.`,
      dedupeKey: (studentId) => `survey:${e.id}:${studentId}`,
    });
  }
  sent += await notifyStudents(
    prisma,
    born.map((s) => s.id),
    {
      kind: 'REMINDER',
      title: 'Chúc mừng sinh nhật',
      body: 'Trung tâm chúc bạn một tuổi mới nhiều niềm vui.',
      dedupeKey: (studentId) => `birthday:${vietnam.getUTCFullYear()}:${studentId}`,
    },
  );
  return sent;
}

export async function runReminders(prisma: PrismaClient, now = new Date()) {
  return {
    classes: await classReminders(prisma, now),
    debts: await debtReminders(prisma, now),
    staff: await staffReminders(prisma, now),
    care: await careNotices(prisma, now),
    followUps: await followUps(prisma, now),
    workflowTasks: await runWorkflows(prisma, now),
    webhooks: await deliverWebhooks(prisma),
    published: await publishDue(prisma),
  };
}

/** For the worker, which has no database client of its own. */
export function createReminderJob(databaseUrl: string) {
  const prisma = createPrismaClient(databaseUrl);
  return {
    run: () => runReminders(prisma),
    close: () => prisma.$disconnect(),
  };
}
