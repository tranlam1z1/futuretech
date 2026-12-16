import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { day, studentCode, studentScope } from '../../people/application/students.js';
import { toCsv } from '../domain/csv.js';
import { STUDENT_COLUMNS } from '../domain/student-rows.js';

const RELATION = { FATHER: 'cha', MOTHER: 'me', OTHER: 'khac' } as const;
const MAX_EXPORT = 5000;

/** Students the actor manages, in the same columns the import reads. Branch optional. */
export async function exportStudents(
  ctx: IdentityContext,
  actor: Actor,
  filter: { branchId?: string },
  meta: RequestMeta,
) {
  requireScope(actor, 'integrations:manage');
  const rows = await ctx.prisma.student.findMany({
    where: {
      AND: [
        studentScope(actor, 'students:manage'),
        filter.branchId ? { branchId: filter.branchId } : {},
      ],
    },
    include: {
      guardians: {
        where: { revokedAt: null },
        orderBy: { createdAt: 'asc' },
        take: 1,
        include: { guardian: true },
      },
    },
    orderBy: { number: 'asc' },
    take: MAX_EXPORT,
  });
  const lines = rows.map((s) => {
    const link = s.guardians[0];
    return [
      studentCode(s.number),
      s.name,
      day(s.birthDate),
      s.school ?? '',
      s.grade ?? '',
      link?.guardian.name ?? '',
      link?.guardian.phone ?? '',
      link?.guardian.email ?? '',
      link ? RELATION[link.relationship] : '',
    ];
  });
  await recordAudit(ctx.prisma, meta, {
    actorId: actor.userId,
    action: 'export.students',
    objectType: 'student',
    branchId: filter.branchId ?? null,
    data: { rows: rows.length },
  });
  return {
    filename: `hoc-vien-${new Date().toISOString().slice(0, 10)}.csv`,
    count: rows.length,
    csv: toCsv([[...STUDENT_COLUMNS], ...lines]),
  };
}
