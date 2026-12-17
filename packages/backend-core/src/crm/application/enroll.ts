import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { branchScope } from '../../identity/domain/access.js';
import { findStudent, studentCode, studentScope } from '../../people/application/students.js';
import { actionMoveProblem } from '../domain/pipeline.js';
import { addEvent, conflict, day, findLead, guarded, invalid, stale } from './shared.js';
import { enrolledStudentId } from './enrolled.js';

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
    /** An existing profile the officer picked: nothing new is created. */
    studentId?: string;
    /** The officer looked at the matching profiles and this is a different child. */
    createNew?: boolean;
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
    const studentId = input.studentId
      ? await reuseStudent(tx, actor, input.studentId, lead.branchId)
      : await newStudent(tx, actor, lead, input);

    if (lead.phone) {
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
      const guardian = await tx.guardian.upsert({
        where: { phone: lead.phone },
        create: { name: lead.parentName, phone: lead.phone, email: lead.email },
        update: {},
      });
      // An existing link, verified or revoked, is left as staff decided it.
      await tx.guardianLink.upsert({
        where: { guardianId_studentId: { guardianId: guardian.id, studentId } },
        create: { guardianId: guardian.id, studentId, relationship: input.relationship },
        update: {},
      });
    }
    // The column holds one lead per student. A returning student keeps the first lead's link and
    // this lead records the profile in its enrolment event (see `enrolledStudentId`).
    const taken = await tx.lead.count({ where: { studentId, id: { not: id } } });
    await guarded(tx, id, input.version, {
      stage: 'ENROLLED',
      ...(taken ? {} : { studentId }),
    });
    await addEvent(tx, id, 'ENROLLED', actor.userId, null, {
      studentId,
      reused: !!input.studentId,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.enrolled',
      objectType: 'lead',
      objectId: id,
      branchId: lead.branchId,
      data: { studentId, reused: !!input.studentId },
    });
    return { studentId };
  });
}

type Tx = Parameters<typeof findLead>[0];

const sameChild = (name: string, birth: string) => ({
  name: { equals: name.trim(), mode: 'insensitive' as const },
  birthDate: new Date(`${birth}T00:00:00Z`),
});

async function reuseStudent(tx: Tx, actor: Actor, studentId: string, branchId: string) {
  const student = await findStudent(tx, actor, studentId, 'students:manage');
  if (student.branchId !== branchId) {
    throw conflict('DIFFERENT_BRANCH', 'Hồ sơ thuộc cơ sở khác. Chuyển cơ sở trước khi nhập học.');
  }
  return student.id;
}

async function newStudent(
  tx: Tx,
  actor: Actor,
  lead: Awaited<ReturnType<typeof findLead>>,
  input: { childName?: string; childBirthDate?: string; createNew?: boolean },
) {
  const name = input.childName ?? lead.childName;
  const birth = input.childBirthDate ?? (lead.childBirthDate ? day(lead.childBirthDate) : null);
  if (!name || !birth) throw invalid('CHILD_REQUIRED', 'Cần họ tên và ngày sinh của học viên');
  if (!lead.phone) throw invalid('PHONE_REQUIRED', 'Cần số điện thoại phụ huynh để tạo hồ sơ');
  if (!input.createNew) {
    const same = await tx.student.count({
      where: { AND: [studentScope(actor, 'students:manage'), sameChild(name, birth)] },
    });
    if (same) {
      throw conflict(
        'STUDENT_MATCH',
        'Đã có hồ sơ học viên cùng họ tên và ngày sinh. Chọn hồ sơ đó hoặc xác nhận tạo mới.',
      );
    }
  }
  const student = await tx.student.create({
    data: {
      name,
      birthDate: new Date(`${birth}T00:00:00Z`),
      branchId: lead.branchId,
      interests: lead.program,
      school: lead.childSchool,
      grade: lead.childGrade,
    },
  });
  return student.id;
}

/**
 * Profiles that may be this lead's child: same name and birth date, or a child of the same phone
 * number (which also returns siblings). Nothing is merged; an officer chooses.
 */
export async function studentMatches(
  ctx: IdentityContext,
  actor: Actor,
  leadId: string,
  query: { childName?: string; childBirthDate?: string },
) {
  const lead = await findLead(ctx.prisma, actor, leadId, 'leads:work');
  const name = query.childName || lead.childName;
  const birth = query.childBirthDate || (lead.childBirthDate ? day(lead.childBirthDate) : null);
  const or = [
    ...(name && birth ? [sameChild(name, birth)] : []),
    ...(lead.phone
      ? [{ guardians: { some: { revokedAt: null, guardian: { phone: lead.phone } } } }]
      : []),
  ];
  if (or.length === 0) return { items: [] };
  const rows = await ctx.prisma.student.findMany({
    where: { AND: [studentScope(actor, 'students:manage'), { branchId: lead.branchId, OR: or }] },
    orderBy: { number: 'asc' },
    take: 20,
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      code: studentCode(r.number),
      name: r.name,
      birthDate: day(r.birthDate),
      sameChild:
        !!name &&
        r.name.trim().toLowerCase() === name.trim().toLowerCase() &&
        day(r.birthDate) === birth,
    })),
  };
}

/** Where the enrolled child stands now: classes, and tuition contracts for those who see money. */
export async function leadAdmission(ctx: IdentityContext, actor: Actor, leadId: string) {
  const lead = await findLead(ctx.prisma, actor, leadId, 'leads:read');
  const studentId = await enrolledStudentId(ctx.prisma, lead);
  if (!studentId) return { enrollments: [], contracts: null };
  // Reading the classes needs the same reach as reading the profile.
  await findStudent(ctx.prisma, actor, studentId, 'students:read');
  const finance = branchScope(actor.grants, 'finance:read');
  const [enrollments, contracts] = await Promise.all([
    ctx.prisma.enrollment.findMany({
      where: { studentId },
      include: { class: true },
      orderBy: { startedAt: 'desc' },
    }),
    finance
      ? ctx.prisma.contract.findMany({
          where: { studentId, ...(finance === 'all' ? {} : { branchId: { in: finance } }) },
          orderBy: { createdAt: 'desc' },
        })
      : null,
  ]);
  return {
    enrollments: enrollments.map((e) => ({
      classId: e.classId,
      className: e.class.name,
      status: e.status,
    })),
    contracts:
      contracts?.map((c) => ({
        id: c.id,
        planName: c.planName,
        total: c.total,
        status: c.status,
      })) ?? null,
  };
}
