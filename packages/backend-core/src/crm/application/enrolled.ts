import type { Db } from '../../identity/application/context.js';

/** The profile a lead led to: its own link, or for a returning student its enrolment event. */
export async function enrolledStudentId(
  db: Db,
  lead: { id: string; studentId: string | null },
): Promise<string | null> {
  if (lead.studentId) return lead.studentId;
  const event = await db.leadEvent.findFirst({
    where: { leadId: lead.id, kind: 'ENROLLED' },
    orderBy: { createdAt: 'desc' },
  });
  return (event?.data as { studentId?: string } | null)?.studentId ?? null;
}
