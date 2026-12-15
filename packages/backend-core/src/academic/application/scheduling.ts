import type { Db } from '../../identity/application/context.js';
import { conflict } from './access.js';

export interface Slot {
  startsAt: Date;
  endsAt: Date;
  roomId: string;
  teacherId: string;
}

/**
 * Names the first live session that overlaps a planned slot in the same room or with the same
 * teacher. The database constraint is the real guard; this gives the user the reason.
 */
export async function findConflict(db: Db, slots: Slot[], ignoreSessionIds: string[] = []) {
  if (slots.length === 0) return null;
  const clash = await db.classSession.findFirst({
    where: {
      status: { not: 'CANCELLED' },
      ...(ignoreSessionIds.length > 0 ? { id: { notIn: ignoreSessionIds } } : {}),
      OR: slots.flatMap((slot) => {
        const overlap = { startsAt: { lt: slot.endsAt }, endsAt: { gt: slot.startsAt } };
        return [
          { ...overlap, roomId: slot.roomId },
          { ...overlap, teacherId: slot.teacherId },
        ];
      }),
    },
  });
  if (!clash) return null;
  const slot = slots.find(
    (s) =>
      s.startsAt < clash.endsAt &&
      s.endsAt > clash.startsAt &&
      (s.roomId === clash.roomId || s.teacherId === clash.teacherId),
  )!;
  return {
    kind: slot.roomId === clash.roomId ? ('ROOM' as const) : ('TEACHER' as const),
    startsAt: slot.startsAt.toISOString(),
  };
}

export const scheduleConflict = (details: unknown[]) =>
  conflict('SCHEDULE_CONFLICT', 'Lịch bị trùng phòng hoặc giáo viên', details);

/** The exclusion constraints fire when two requests race past the check above. */
export function asScheduleConflict(error: unknown): never {
  const text = String((error as Error | undefined)?.message ?? '');
  const match = /class_sessions_(room|teacher)_no_overlap/.exec(text);
  if (!match) throw error;
  throw scheduleConflict([{ kind: match[1] === 'room' ? 'ROOM' : 'TEACHER' }]);
}
