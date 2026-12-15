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
