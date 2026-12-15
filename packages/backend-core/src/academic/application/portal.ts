import type { Prisma } from '@futuretech/database';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { invalid } from './access.js';
import { sessionItem } from './classes.js';

const include = { class: true, room: true, teacher: true } as const;

/** Sessions of the classes a student is enrolled in, plus makeup bookings. */
async function scheduleOf(
  ctx: IdentityContext,
  studentId: string,
  range: { from: string; to: string },
) {
  const [from, to] = [new Date(range.from), new Date(range.to)];
  if (!(from < to)) throw invalid('INVALID_RANGE', 'Khoảng thời gian không hợp lệ');
  const where: Prisma.ClassSessionWhereInput = {
    startsAt: { gte: from, lte: to },
    OR: [
      { class: { enrollments: { some: { studentId, status: 'ACTIVE' } } } },
      { attendance: { some: { studentId, kind: 'MAKEUP' } } },
    ],
  };
  const rows = await ctx.prisma.classSession.findMany({
    where,
    include,
    orderBy: { startsAt: 'asc' },
  });
  return { items: rows.map((s) => sessionItem(s.class, s)) };
}

export const childSchedule = scheduleOf;

export async function ownSchedule(
  ctx: IdentityContext,
  actor: Actor,
  range: { from: string; to: string },
) {
  const student = await ctx.prisma.student.findFirst({
    where: { userId: actor.userId, active: true },
  });
  if (!student) return { items: [] };
  return scheduleOf(ctx, student.id, range);
}
