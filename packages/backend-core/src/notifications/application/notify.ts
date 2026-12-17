import type { Db } from '../../identity/application/context.js';

export type NotificationKind =
  'GRADES_PUBLISHED' | 'CERTIFICATE_ISSUED' | 'REPORT_PUBLISHED' | 'ANNOUNCEMENT' | 'REMINDER';

/** The accounts that may read about a student: their own, and verified, live parent links. */
export async function recipientsOf(
  db: Db,
  studentIds: readonly string[],
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>(studentIds.map((id) => [id, []]));
  if (studentIds.length === 0) return result;
  const students = await db.student.findMany({
    where: { id: { in: [...studentIds] }, active: true },
    select: {
      id: true,
      userId: true,
      guardians: {
        where: { verifiedAt: { not: null }, revokedAt: null, guardian: { userId: { not: null } } },
        select: { guardian: { select: { userId: true } } },
      },
    },
  });
  for (const s of students) {
    const ids = [s.userId, ...s.guardians.map((g) => g.guardian.userId)].filter(
      (id): id is string => id !== null,
    );
    result.set(s.id, [...new Set(ids)]);
  }
  return result;
}

export interface Notice {
  kind: NotificationKind;
  title: string;
  body: string;
  /** Same event, same key: a repeat adds nothing. */
  dedupeKey: (studentId: string) => string;
}

/** Writes in the caller's transaction. Returns how many new notices were created. */
export async function notifyStudents(
  db: Db,
  studentIds: readonly string[],
  notice: Notice,
): Promise<number> {
  const recipients = await recipientsOf(db, studentIds);
  const rows = [...recipients].flatMap(([studentId, userIds]) =>
    userIds.map((userId) => ({
      userId,
      studentId,
      kind: notice.kind,
      title: notice.title,
      body: notice.body,
      dedupeKey: notice.dedupeKey(studentId),
    })),
  );
  if (rows.length === 0) return 0;
  const { count } = await db.notification.createMany({ data: rows, skipDuplicates: true });
  return count;
}

/** In-app notice to one staff account. The same key never notifies twice. */
export async function notifyUser(
  db: Db,
  userId: string,
  notice: { title: string; body: string; dedupeKey: string },
): Promise<void> {
  await db.notification.createMany({
    data: [{ userId, kind: 'REMINDER', ...notice }],
    skipDuplicates: true,
  });
}
