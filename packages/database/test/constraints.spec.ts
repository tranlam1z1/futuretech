import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, test } from 'vitest';
import { prisma } from './database.js';

afterAll(() => prisma.$disconnect());

const email = () => `${randomUUID()}@example.test`;
const user = (data: { email?: string; phone?: string }) =>
  prisma.user.create({ data: { name: 'Synthetic', passwordHash: 'x', ...data } });

describe('identity constraints', () => {
  test('an account needs an email or a phone', async () => {
    await expect(user({})).rejects.toThrow(/users_identifier_check/);
  });

  test('an email belongs to one account', async () => {
    const address = email();
    await user({ email: address });
    await expect(user({ email: address })).rejects.toThrow(/Unique constraint/);
  });

  test('an org-wide role cannot be granted twice', async () => {
    const { id } = await user({ email: email() });
    const grant = () => prisma.roleGrant.create({ data: { userId: id, role: 'ADMIN' } });
    await grant();
    await expect(grant()).rejects.toThrow(/Unique constraint/);
  });

  test('audit events cannot be changed or removed', async () => {
    const event = await prisma.auditEvent.create({
      data: { action: 'test', objectType: 'test' },
    });
    const where = { id: event.id };
    await expect(prisma.auditEvent.update({ where, data: { action: 'x' } })).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.auditEvent.delete({ where })).rejects.toThrow(/append-only/);
  });
});

describe('people constraints', () => {
  test('a student account may have no identifier; other accounts may not', async () => {
    await expect(
      prisma.user.create({ data: { name: 'S', passwordHash: '!', kind: 'STUDENT' } }),
    ).resolves.toMatchObject({ kind: 'STUDENT' });
    await expect(
      prisma.user.create({ data: { name: 'P', passwordHash: 'x', kind: 'PARENT' } }),
    ).rejects.toThrow(/users_identifier_check/);
  });

  test('a guardian is linked to a student once', async () => {
    const branch = await prisma.branch.create({
      data: { code: `T-${randomUUID().slice(0, 8)}`, name: 'Cơ sở giả lập' },
    });
    const student = await prisma.student.create({
      data: { name: 'S', birthDate: new Date('2015-01-01'), branchId: branch.id },
    });
    const guardian = await prisma.guardian.create({
      data: { name: 'G', phone: `+84${Date.now()}` },
    });
    const link = () =>
      prisma.guardianLink.create({
        data: { studentId: student.id, guardianId: guardian.id, relationship: 'OTHER' },
      });
    await link();
    await expect(link()).rejects.toThrow(/Unique constraint/);
  });
});

describe('published lessons', () => {
  async function published() {
    const program = await prisma.program.create({
      data: { code: `P-${randomUUID().slice(0, 8)}`, name: 'P', area: 'Robotics' },
    });
    const course = await prisma.course.create({
      data: {
        programId: program.id,
        code: `C-${randomUUID().slice(0, 8)}`,
        name: 'C',
        level: 1,
        ageMin: 6,
        ageMax: 9,
      },
    });
    const chapter = await prisma.chapter.create({
      data: { courseId: course.id, title: 'Ch', position: 1 },
    });
    const lesson = await prisma.lesson.create({
      data: { chapterId: chapter.id, title: 'L', position: 1 },
    });
    const version = await prisma.lessonVersion.create({
      data: {
        lessonId: lesson.id,
        number: 1,
        title: 'L',
        content: '<p>a</p>',
        authorId: randomUUID(),
        items: { create: { position: 1, kind: 'LINK', title: 'x', url: 'https://example.test' } },
      },
      include: { items: true },
    });
    await prisma.lessonVersion.update({ where: { id: version.id }, data: { status: 'PUBLISHED' } });
    return version;
  }

  test('cannot have their text, attachments or status rewritten', async () => {
    const version = await published();
    const where = { id: version.id };
    const item = version.items[0]!;
    for (const change of [
      prisma.lessonVersion.update({ where, data: { content: '<p>b</p>' } }),
      prisma.lessonVersion.update({ where, data: { status: 'DRAFT' } }),
      prisma.lessonVersion.delete({ where }),
      prisma.lessonItem.update({ where: { id: item.id }, data: { url: 'https://other.test' } }),
      prisma.lessonItem.delete({ where: { id: item.id } }),
      prisma.lessonItem.create({
        data: { versionId: version.id, position: 2, kind: 'LINK', title: 'y' },
      }),
    ]) {
      await expect(change).rejects.toThrow(/immutable/);
    }
  });

  test('may only be archived', async () => {
    const version = await published();
    await expect(
      prisma.lessonVersion.update({ where: { id: version.id }, data: { status: 'ARCHIVED' } }),
    ).resolves.toMatchObject({ status: 'ARCHIVED' });
  });
});

describe('academic constraints', () => {
  async function setup() {
    const tag = randomUUID().slice(0, 8);
    const branch = await prisma.branch.create({ data: { code: `A-${tag}`, name: 'A' } });
    const program = await prisma.program.create({
      data: { code: `P-${tag}`, name: 'P', area: 'x' },
    });
    const course = await prisma.course.create({
      data: { programId: program.id, code: `C-${tag}`, name: 'C', level: 1, ageMin: 6, ageMax: 12 },
    });
    const user = (n: string) =>
      prisma.user.create({
        data: { name: n, email: `${randomUUID()}@example.test`, passwordHash: 'x' },
      });
    const [t1, t2] = [await user('t1'), await user('t2')];
    const [r1, r2] = await Promise.all(
      ['r1', 'r2'].map((name) => prisma.room.create({ data: { branchId: branch.id, name } })),
    );
    const klass = await prisma.schoolClass.create({
      data: {
        branchId: branch.id,
        courseId: course.id,
        code: `K-${tag}`,
        name: 'K',
        teacherId: t1.id,
        capacity: 10,
        startDate: new Date('2027-01-04'),
      },
    });
    return { branch, klass, t1, t2, r1: r1!, r2: r2! };
  }
  const at = (h: number, m = 0) => new Date(Date.UTC(2027, 0, 4, h, m));
  const session = (
    s: Awaited<ReturnType<typeof setup>>,
    n: number,
    o: {
      room?: string;
      teacher?: string;
      from?: Date;
      to?: Date;
      status?: 'PLANNED' | 'CANCELLED';
    },
  ) =>
    prisma.classSession.create({
      data: {
        classId: s.klass.id,
        number: n,
        roomId: o.room ?? s.r1.id,
        teacherId: o.teacher ?? s.t1.id,
        startsAt: o.from ?? at(10),
        endsAt: o.to ?? at(12),
        status: o.status ?? 'PLANNED',
      },
    });

  test('a room cannot host two overlapping live sessions', async () => {
    const s = await setup();
    await session(s, 1, {});
    await expect(session(s, 2, { teacher: s.t2.id, from: at(11), to: at(13) })).rejects.toThrow(
      /room_no_overlap/,
    );
    await expect(
      session(s, 3, { room: s.r2.id, teacher: s.t2.id, from: at(12), to: at(14) }),
    ).resolves.toBeDefined();
  });

  test('a teacher cannot teach two overlapping live sessions', async () => {
    const s = await setup();
    await session(s, 1, {});
    await expect(session(s, 2, { room: s.r2.id, from: at(11), to: at(13) })).rejects.toThrow(
      /teacher_no_overlap/,
    );
  });

  test('a cancelled session frees its room and teacher', async () => {
    const s = await setup();
    await session(s, 1, { status: 'CANCELLED' });
    await expect(session(s, 2, {})).resolves.toBeDefined();
  });

  test('a session cannot end before it starts', async () => {
    const s = await setup();
    await expect(session(s, 1, { from: at(12), to: at(10) })).rejects.toThrow(/time_check/);
  });

  test('attendance matches the enrolment, and its history cannot be rewritten', async () => {
    const s = await setup();
    const other = await setup();
    const student = await prisma.student.create({
      data: { name: 'S', birthDate: new Date('2016-01-01'), branchId: s.branch.id },
    });
    const enrolment = await prisma.enrollment.create({
      data: { studentId: student.id, classId: s.klass.id },
    });
    const mine = await session(s, 1, {});
    const theirs = await session(other, 1, {});
    const mark = (sessionId: string, kind: 'REGULAR' | 'MAKEUP') =>
      prisma.attendance.create({
        data: {
          sessionId,
          studentId: student.id,
          enrollmentId: enrolment.id,
          kind,
          status: kind === 'MAKEUP' ? 'EXPECTED' : 'PRESENT',
          recordedBy: s.t1.id,
        },
      });
    await expect(mark(theirs.id, 'REGULAR')).rejects.toThrow(/attendance_class_mismatch/);
    await expect(mark(mine.id, 'MAKEUP')).rejects.toThrow(/attendance_class_mismatch/);
    const record = await mark(mine.id, 'REGULAR');
    await expect(mark(mine.id, 'REGULAR')).rejects.toThrow(/Unique constraint/);
    const change = await prisma.attendanceChange.create({
      data: { attendanceId: record.id, changedBy: s.t1.id, toStatus: 'PRESENT' },
    });
    await expect(
      prisma.attendanceChange.update({ where: { id: change.id }, data: { reason: 'x' } }),
    ).rejects.toThrow(/append-only/);
  });
});

describe('taught sessions', () => {
  async function pinned() {
    const tag = randomUUID().slice(0, 8);
    const branch = await prisma.branch.create({ data: { code: `T-${tag}`, name: 'T' } });
    const program = await prisma.program.create({
      data: { code: `P-${tag}`, name: 'P', area: 'x' },
    });
    const course = await prisma.course.create({
      data: { programId: program.id, code: `C-${tag}`, name: 'C', level: 1, ageMin: 6, ageMax: 12 },
    });
    const chapter = await prisma.chapter.create({
      data: { courseId: course.id, title: 'c', position: 1 },
    });
    const lesson = await prisma.lesson.create({
      data: { chapterId: chapter.id, title: 'L', position: 1 },
    });
    const [v1, v2] = await Promise.all(
      [1, 2].map((number) =>
        prisma.lessonVersion.create({
          data: { lessonId: lesson.id, number, title: 'L', content: '', authorId: randomUUID() },
        }),
      ),
    );
    const teacher = await prisma.user.create({
      data: { name: 't', email: `${randomUUID()}@example.test`, passwordHash: 'x' },
    });
    const room = await prisma.room.create({ data: { branchId: branch.id, name: 'r' } });
    const klass = await prisma.schoolClass.create({
      data: {
        branchId: branch.id,
        courseId: course.id,
        code: `K-${tag}`,
        name: 'K',
        teacherId: teacher.id,
        capacity: 5,
        startDate: new Date('2027-01-04'),
      },
    });
    const session = await prisma.classSession.create({
      data: {
        classId: klass.id,
        number: 1,
        roomId: room.id,
        teacherId: teacher.id,
        startsAt: new Date('2027-01-04T10:00:00Z'),
        endsAt: new Date('2027-01-04T11:00:00Z'),
      },
    });
    const link = await prisma.sessionLesson.create({
      data: { sessionId: session.id, lessonId: lesson.id, assignedBy: teacher.id },
    });
    return { link, v1: v1!, v2: v2! };
  }

  test('an unpinned session can change lesson version; once pinned it cannot', async () => {
    const { link, v1, v2 } = await pinned();
    await expect(
      prisma.sessionLesson.update({
        where: { id: link.id },
        data: { versionId: v1.id, pinnedAt: new Date() },
      }),
    ).resolves.toBeDefined();
    await expect(
      prisma.sessionLesson.update({ where: { id: link.id }, data: { versionId: v2.id } }),
    ).rejects.toThrow(/pinned/);
    await expect(
      prisma.sessionLesson.update({ where: { id: link.id }, data: { versionId: null } }),
    ).rejects.toThrow(/pinned/);
    await expect(prisma.sessionLesson.delete({ where: { id: link.id } })).rejects.toThrow(/pinned/);
  });

  test('a pin always has its time, and approved hosts are unique', async () => {
    const { link, v1 } = await pinned();
    await expect(
      prisma.sessionLesson.update({ where: { id: link.id }, data: { versionId: v1.id } }),
    ).rejects.toThrow(/pin_check/);
    const user = await prisma.user.findFirstOrThrow();
    const host = `h${randomUUID().slice(0, 6)}.example.test`;
    const add = () => prisma.allowedHost.create({ data: { host, name: 'x', createdBy: user.id } });
    await add();
    await expect(add()).rejects.toThrow(/Unique constraint/);
  });
});

describe('crm constraints', () => {
  const newLead = async () => {
    const branch = await prisma.branch.create({
      data: { code: `L-${randomUUID().slice(0, 8)}`.toUpperCase(), name: 'Cơ sở lead' },
    });
    return prisma.lead.create({
      data: {
        branchId: branch.id,
        parentName: 'Phụ huynh giả',
        source: 'MANUAL',
        phone: '0900000000',
      },
    });
  };

  test('timeline events cannot be changed or removed', async () => {
    const lead = await newLead();
    const event = await prisma.leadEvent.create({
      data: { leadId: lead.id, kind: 'NOTE', body: 'x' },
    });
    const where = { id: event.id };
    await expect(prisma.leadEvent.update({ where, data: { body: 'y' } })).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.leadEvent.delete({ where })).rejects.toThrow(/append-only/);
  });

  test('a lead needs a phone or an email, and a lost lead needs a reason', async () => {
    const lead = await newLead();
    await expect(
      prisma.lead.update({ where: { id: lead.id }, data: { stage: 'LOST' } }),
    ).rejects.toThrow(/leads_lost_reason_check/);
    const branchId = lead.branchId;
    await expect(
      prisma.lead.create({ data: { branchId, parentName: 'A', source: 'WEBSITE' } }),
    ).rejects.toThrow(/leads_contact_check/);
  });
});

describe('cms constraints', () => {
  const page = (data: object = {}) =>
    prisma.sitePage.create({
      data: {
        slug: `p-${randomUUID().slice(0, 8)}`,
        kind: 'PAGE',
        title: 'Trang giả',
        createdBy: randomUUID(),
        ...data,
      },
    });

  test('a published page always carries what visitors see', async () => {
    await expect(page({ status: 'PUBLISHED' })).rejects.toThrow(/site_pages_published_check/);
    await expect(page({ status: 'PUBLISHED', published: { title: 'x' } })).resolves.toBeDefined();
  });

  test('a slug belongs to one page, and a course page is for course pages only', async () => {
    const slug = `p-${randomUUID().slice(0, 8)}`;
    await page({ slug });
    await expect(page({ slug })).rejects.toThrow(/Unique constraint/);
    await expect(page({ kind: 'POST', courseId: randomUUID() })).rejects.toThrow(
      /site_pages_course_check|Foreign key/,
    );
  });
});

describe('assessment constraints', () => {
  async function setup() {
    const tag = randomUUID().slice(0, 8);
    const branch = await prisma.branch.create({ data: { code: `W-${tag}`, name: 'W' } });
    const program = await prisma.program.create({
      data: { code: `P-${tag}`, name: 'P', area: 'x' },
    });
    const course = await prisma.course.create({
      data: { programId: program.id, code: `C-${tag}`, name: 'C', level: 1, ageMin: 6, ageMax: 12 },
    });
    const teacher = await prisma.user.create({
      data: { name: 't', email: `${randomUUID()}@example.test`, passwordHash: 'x' },
    });
    const klass = await prisma.schoolClass.create({
      data: {
        branchId: branch.id,
        courseId: course.id,
        code: `K-${tag}`,
        name: 'K',
        teacherId: teacher.id,
        capacity: 10,
        startDate: new Date('2027-01-04'),
      },
    });
    const student = await prisma.student.create({
      data: { name: 'S', birthDate: new Date('2015-01-01'), branchId: branch.id },
    });
    const enrollment = await prisma.enrollment.create({
      data: { studentId: student.id, classId: klass.id },
    });
    return { klass, teacher, course, enrollment };
  }
  const assignment = (s: Awaited<ReturnType<typeof setup>>, data: object = {}) =>
    prisma.assignment.create({
      data: { classId: s.klass.id, kind: 'PROJECT', title: 'T', createdBy: s.teacher.id, ...data },
    });

  test('a draft is unpublished and a published assignment says when', async () => {
    const s = await setup();
    await expect(assignment(s, { status: 'PUBLISHED' })).rejects.toThrow(
      /assignments_publish_check/,
    );
    await expect(
      assignment(s, { status: 'PUBLISHED', publishedAt: new Date() }),
    ).resolves.toBeDefined();
  });

  test('time limits belong to quizzes and attempts stay within bounds', async () => {
    const s = await setup();
    await expect(assignment(s, { timeLimitMin: 10 })).rejects.toThrow(/assignments_time_check/);
    await expect(assignment(s, { maxAttempts: 0 })).rejects.toThrow(/assignments_attempts_check/);
    await expect(assignment(s, { kind: 'QUIZ', timeLimitMin: 10 })).resolves.toBeDefined();
  });

  test('an enrollment hands in each attempt once, and a grade is public only when it exists', async () => {
    const s = await setup();
    const a = await assignment(s);
    const mine = { assignmentId: a.id, enrollmentId: s.enrollment.id };
    await prisma.submission.create({ data: { ...mine, attempt: 1 } });
    await expect(prisma.submission.create({ data: { ...mine, attempt: 1 } })).rejects.toThrow(
      /Unique constraint/,
    );
    await expect(prisma.submission.create({ data: { ...mine, attempt: 0 } })).rejects.toThrow(
      /submissions_attempt_check/,
    );
    await expect(
      prisma.submission.create({ data: { ...mine, attempt: 2, publishedAt: new Date() } }),
    ).rejects.toThrow(/submissions_publish_check/);
    await expect(
      prisma.submission.create({ data: { ...mine, attempt: 3, status: 'GRADED' } }),
    ).rejects.toThrow(/submissions_graded_check/);
    await expect(
      prisma.submission.create({
        data: { ...mine, attempt: 4, status: 'GRADED', score: 5, publishedAt: new Date() },
      }),
    ).resolves.toBeDefined();
  });

  test('an enrollment has one certificate; a revoke needs its reason', async () => {
    const s = await setup();
    const base = {
      enrollmentId: s.enrollment.id,
      attendanceRate: 90,
      averageScore: 80,
      issuedBy: s.teacher.id,
    };
    await expect(
      prisma.certificate.create({ data: { ...base, code: randomUUID(), attendanceRate: 101 } }),
    ).rejects.toThrow(/certificates_rates_check/);
    await expect(
      prisma.certificate.create({ data: { ...base, code: randomUUID(), revokedAt: new Date() } }),
    ).rejects.toThrow(/certificates_revoke_check/);
    await prisma.certificate.create({ data: { ...base, code: randomUUID() } });
    await expect(
      prisma.certificate.create({ data: { ...base, code: randomUUID() } }),
    ).rejects.toThrow(/Unique constraint/);
  });
});

describe('import constraints', () => {
  test('a record of an outside system maps to one of ours, once', async () => {
    const key = { source: `src-${randomUUID()}`, kind: 'student', externalId: 'A1' };
    await prisma.externalId.create({ data: { ...key, entityId: randomUUID() } });
    await expect(
      prisma.externalId.create({ data: { ...key, entityId: randomUUID() } }),
    ).rejects.toThrow(/Unique constraint/);
    await expect(
      prisma.externalId.create({
        data: { ...key, source: `${key.source}-2`, entityId: randomUUID() },
      }),
    ).resolves.toBeDefined();
  });

  test('a run cannot report more records than it read', async () => {
    const branch = await prisma.branch.create({
      data: { code: `IJ-${randomUUID().slice(0, 8)}`, name: 'Import' },
    });
    const run = { kind: 'student', source: 's', branchId: branch.id, mode: 'DRY_RUN' as const };
    const base = {
      ...run,
      fileHash: 'h',
      createdBy: randomUUID(),
      rows: 2,
      created: 1,
      existing: 1,
      errors: 0,
    };
    await expect(prisma.importJob.create({ data: { ...base, errors: 1 } })).rejects.toThrow(
      /import_jobs_counts_check/,
    );
    await expect(prisma.importJob.create({ data: { ...base, created: -1 } })).rejects.toThrow(
      /import_jobs_counts_check/,
    );
    await expect(prisma.importJob.create({ data: base })).resolves.toBeDefined();
  });
});

describe('billing constraints', () => {
  const setup = async () => {
    const tag = randomUUID().slice(0, 8);
    const branch = await prisma.branch.create({ data: { code: `BL-${tag}`, name: 'Billing' } });
    const owner = await user({ email: email() });
    const program = await prisma.program.create({
      data: { code: `BP-${tag}`, name: 'P', area: 'R' },
    });
    const course = await prisma.course.create({
      data: {
        programId: program.id,
        code: `BC-${tag}`,
        name: 'C',
        level: 1,
        ageMin: 6,
        ageMax: 12,
      },
    });
    const klass = await prisma.schoolClass.create({
      data: {
        branchId: branch.id,
        courseId: course.id,
        code: `BK-${tag}`,
        name: 'K',
        teacherId: owner.id,
        capacity: 5,
        startDate: new Date(),
      },
    });
    const student = await prisma.student.create({
      data: { name: 'S', birthDate: new Date('2016-01-01'), branchId: branch.id },
    });
    const enrollment = await prisma.enrollment.create({
      data: { studentId: student.id, classId: klass.id },
    });
    const plan = await prisma.feePlan.create({
      data: {
        courseId: course.id,
        name: 'P',
        unit: 'COURSE',
        amount: 100,
        validFrom: new Date('2026-01-01'),
      },
    });
    return { branch, owner, klass, student, enrollment, plan };
  };
  const contractData = (s: Awaited<ReturnType<typeof setup>>, extra: object = {}) => ({
    enrollmentId: s.enrollment.id,
    studentId: s.student.id,
    classId: s.klass.id,
    branchId: s.branch.id,
    feePlanId: s.plan.id,
    planName: 'P',
    unit: 'COURSE' as const,
    unitAmount: 100,
    quantity: 1,
    listAmount: 100,
    discountAmount: 0,
    total: 100,
    createdBy: s.owner.id,
    ...extra,
  });

  test('prices and discounts stay inside sensible ranges', async () => {
    const s = await setup();
    await expect(
      prisma.feePlan.create({
        data: {
          courseId: s.plan.courseId,
          name: 'x',
          unit: 'COURSE',
          amount: -1,
          validFrom: new Date(),
        },
      }),
    ).rejects.toThrow(/fee_plans_amount_check/);
    await expect(
      prisma.feePlan.create({
        data: {
          courseId: s.plan.courseId,
          name: 'x',
          unit: 'COURSE',
          amount: 1,
          validFrom: new Date('2026-02-01'),
          validTo: new Date('2026-01-01'),
        },
      }),
    ).rejects.toThrow(/fee_plans_window_check/);
    await expect(
      prisma.discount.create({
        data: {
          code: randomUUID(),
          name: 'd',
          kind: 'PROMO',
          type: 'PERCENT',
          value: 101,
          validFrom: new Date(),
        },
      }),
    ).rejects.toThrow(/discounts_value_check/);
  });

  test('a contract must add up, and an enrolment has one live contract', async () => {
    const s = await setup();
    await expect(prisma.contract.create({ data: contractData(s, { total: 99 }) })).rejects.toThrow(
      /contracts_amounts_check/,
    );
    await expect(
      prisma.contract.create({ data: contractData(s, { discountAmount: 200, total: -100 }) }),
    ).rejects.toThrow(/contracts_amounts_check/);
    const live = await prisma.contract.create({ data: contractData(s) });
    await expect(prisma.contract.create({ data: contractData(s) })).rejects.toThrow(
      /Unique constraint/,
    );
    await prisma.contract.update({
      where: { id: live.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'x' },
    });
    await expect(prisma.contract.create({ data: contractData(s) })).resolves.toBeDefined();
    await expect(
      prisma.contract.update({ where: { id: live.id }, data: { status: 'CONFIRMED' } }),
    ).rejects.toThrow(/contracts_status_check/);
  });

  test('receipts are positive, refunds carry a reason, and the ledger is append-only', async () => {
    const s = await setup();
    const contract = await prisma.contract.create({ data: contractData(s) });
    const due = await prisma.receivable.create({
      data: {
        contractId: contract.id,
        branchId: s.branch.id,
        seq: 1,
        dueDate: new Date(),
        amount: 100,
      },
    });
    const base = {
      receivableId: due.id,
      branchId: s.branch.id,
      kind: 'PAYMENT' as const,
      amount: 50,
      method: 'CASH' as const,
      receivedAt: new Date(),
      createdBy: s.owner.id,
    };
    await expect(
      prisma.payment.create({ data: { ...base, amount: 0, idempotencyKey: randomUUID() } }),
    ).rejects.toThrow(/payments_amount_check/);
    await expect(
      prisma.payment.create({ data: { ...base, kind: 'REFUND', idempotencyKey: randomUUID() } }),
    ).rejects.toThrow(/payments_refund_reason_check/);
    const key = randomUUID();
    const paid = await prisma.payment.create({ data: { ...base, idempotencyKey: key } });
    await expect(prisma.payment.create({ data: { ...base, idempotencyKey: key } })).rejects.toThrow(
      /Unique constraint/,
    );
    await expect(
      prisma.payment.update({ where: { id: paid.id }, data: { amount: 1 } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.payment.delete({ where: { id: paid.id } })).rejects.toThrow(/append-only/);
    await expect(
      prisma.receivable.create({
        data: {
          contractId: contract.id,
          branchId: s.branch.id,
          seq: 1,
          dueDate: new Date(),
          amount: 1,
        },
      }),
    ).rejects.toThrow(/Unique constraint/);
  });
});
