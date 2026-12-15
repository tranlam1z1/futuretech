import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { actionMoveProblem } from '../domain/pipeline.js';
import { addEvent, conflict, day, findLead, guarded, invalid, stale } from './shared.js';

/**
 * Registered lead → student profile and guardian, both unverified: staff confirm the family
 * the same way as for any other student. The lead keeps its whole history.
 */
export async function enrollLead(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: {
    childName?: string;
    childBirthDate?: string;
    relationship: 'FATHER' | 'MOTHER' | 'OTHER';
    useExisting?: boolean;
    version: number;
  },
  meta: RequestMeta,
) {
  requireScope(actor, 'students:manage');
  return ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM leads WHERE id = ${id}::uuid FOR UPDATE`;
    const lead = await findLead(tx, actor, id, 'leads:work');
    if (lead.version !== input.version) throw stale();
    const problem = actionMoveProblem(lead.stage, 'ENROLLED');
    if (problem)
      throw conflict('NOT_REGISTERED', 'Chỉ lead ở bước "Chốt đăng ký" mới nhập học được');
    const name = input.childName ?? lead.childName;
    const birth = input.childBirthDate ?? (lead.childBirthDate ? day(lead.childBirthDate) : null);
    if (!name || !birth) throw invalid('CHILD_REQUIRED', 'Cần họ tên và ngày sinh của học viên');
    if (!lead.phone) throw invalid('PHONE_REQUIRED', 'Cần số điện thoại phụ huynh để tạo hồ sơ');

    // Same rule as adding a guardian by hand: a known number under another name may be a typo or
    // a recycled number, and the link would put a child on a stranger's family record.
    const known = await tx.guardian.findUnique({ where: { phone: lead.phone } });
    const sameName = known?.name.trim().toLowerCase() === lead.parentName.trim().toLowerCase();
    if (known && !sameName && !input.useExisting) {
      throw conflict(
        'GUARDIAN_EXISTS',
        'Số điện thoại này đã có hồ sơ phụ huynh tên khác. Chỉ dùng lại nếu đúng là cùng một người.',
      );
    }
    const student = await tx.student.create({
      data: {
        name,
        birthDate: new Date(`${birth}T00:00:00Z`),
        branchId: lead.branchId,
        interests: lead.program,
      },
    });
    const guardian = await tx.guardian.upsert({
      where: { phone: lead.phone },
      create: { name: lead.parentName, phone: lead.phone, email: lead.email },
      update: {},
    });
    await tx.guardianLink.create({
      data: { guardianId: guardian.id, studentId: student.id, relationship: input.relationship },
    });
    await guarded(tx, id, input.version, { stage: 'ENROLLED', studentId: student.id });
    await addEvent(tx, id, 'ENROLLED', actor.userId, null, { studentId: student.id });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.enrolled',
      objectType: 'lead',
      objectId: id,
      branchId: lead.branchId,
      data: { studentId: student.id },
    });
    return { studentId: student.id };
  });
}
