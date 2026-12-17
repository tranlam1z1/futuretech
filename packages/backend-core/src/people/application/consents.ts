import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { getChild } from './portal.js';
import { findStudent, notFound } from './students.js';

/**
 * Q07 (D-065). Consent is per child and per purpose, given or withdrawn by a verified parent in
 * the portal, or recorded by staff from a signed paper form. No record means no consent.
 */
export type ConsentPurpose = 'PUBLIC_MEDIA';

const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);

type Row = Prisma.StudentConsentGetPayload<object>;

const view = (r: Row, names: Map<string, string>) => ({
  granted: r.granted,
  source: r.source,
  note: r.note,
  recordedBy: names.get(r.recordedBy) ?? '',
  at: r.createdAt.toISOString(),
});

async function consentsOf(db: Db, studentId: string) {
  const rows = await db.studentConsent.findMany({
    where: { studentId, purpose: 'PUBLIC_MEDIA' },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
  });
  const people = await db.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.recordedBy))] } },
    select: { id: true, name: true },
  });
  const names = new Map(people.map((p) => [p.id, p.name]));
  return {
    purpose: 'PUBLIC_MEDIA' as const,
    granted: rows[0]?.granted ?? false,
    history: rows.map((r) => view(r, names)),
  };
}

/** Staff who may read the profile see the consent and its history. */
export async function studentConsents(ctx: IdentityContext, actor: Actor, studentId: string) {
  await findStudent(ctx.prisma, actor, studentId, 'students:read');
  return consentsOf(ctx.prisma, studentId);
}

/** A verified parent sees their child's. */
export async function childConsents(ctx: IdentityContext, actor: Actor, studentId: string) {
  await getChild(ctx, actor, studentId);
  return consentsOf(ctx.prisma, studentId);
}

async function record(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  input: { granted: boolean; note?: string },
  source: 'PARENT_PORTAL' | 'STAFF_RECORD',
  meta: RequestMeta,
  branchId: string,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.studentConsent.create({
      data: {
        studentId,
        purpose: 'PUBLIC_MEDIA',
        granted: input.granted,
        source,
        note: input.note?.trim() || null,
        recordedBy: actor.userId,
      },
    });
    // Withdrawal takes every public file showing the child off the site at once. Giving consent
    // again does not bring them back: an editor has to add them again.
    const withdrawn = input.granted
      ? 0
      : (
          await tx.mediaAsset.updateMany({
            where: { studentIds: { has: studentId }, withdrawn: false },
            data: { withdrawn: true },
          })
        ).count;
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: input.granted ? 'consent.granted' : 'consent.withdrawn',
      objectType: 'student',
      objectId: studentId,
      branchId,
      data: { purpose: 'PUBLIC_MEDIA', source, withdrawnMedia: withdrawn },
    });
  });
}

export async function setChildConsent(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  input: { granted: boolean },
  meta: RequestMeta,
) {
  await getChild(ctx, actor, studentId);
  const student = await ctx.prisma.student.findUniqueOrThrow({ where: { id: studentId } });
  await record(ctx, actor, studentId, input, 'PARENT_PORTAL', meta, student.branchId);
  return consentsOf(ctx.prisma, studentId);
}

/** From a signed form: staff must say which one. */
export async function setStudentConsent(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  input: { granted: boolean; note?: string },
  meta: RequestMeta,
) {
  const student = await findStudent(ctx.prisma, actor, studentId, 'students:manage');
  if (!input.note?.trim()) throw invalid('Ghi rõ phiếu đồng ý hoặc yêu cầu của phụ huynh');
  await record(ctx, actor, studentId, input, 'STAFF_RECORD', meta, student.branchId);
  return consentsOf(ctx.prisma, studentId);
}

/** Ids, among those given, of children whose latest public-media consent is a yes. */
export async function consentedIds(db: Db, studentIds: readonly string[]): Promise<Set<string>> {
  if (!studentIds.length) return new Set();
  const rows = await db.studentConsent.findMany({
    where: { studentId: { in: [...studentIds] }, purpose: 'PUBLIC_MEDIA' },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { studentId: true, granted: true },
  });
  const latest = new Map<string, boolean>();
  for (const r of rows) if (!latest.has(r.studentId)) latest.set(r.studentId, r.granted);
  return new Set([...latest].filter(([, granted]) => granted).map(([id]) => id));
}

/**
 * For editors tagging a public photo: active children with consent whose name matches. Only the
 * name and branch leave, and only of children whose parents agreed to public photos.
 */
export async function consentedStudents(ctx: IdentityContext, actor: Actor, query: string) {
  const scope = requireScope(actor, 'cms:author');
  const q = query.trim();
  if (q.length < 2) return { items: [] };
  const candidates = await ctx.prisma.student.findMany({
    where: {
      active: true,
      // An author of one branch finds only that branch's children.
      ...(scope === 'all' ? {} : { branchId: { in: scope } }),
      name: { contains: q, mode: 'insensitive' },
      consents: { some: { purpose: 'PUBLIC_MEDIA', granted: true } },
    },
    select: { id: true, name: true, branch: { select: { name: true } } },
    orderBy: { name: 'asc' },
    take: 50,
  });
  const yes = await consentedIds(
    ctx.prisma,
    candidates.map((c) => c.id),
  );
  return {
    items: candidates
      .filter((c) => yes.has(c.id))
      .slice(0, 20)
      .map((c) => ({ id: c.id, name: c.name, branchName: c.branch.name })),
  };
}

/** Throws unless every child named has consent now and is within `scope`. */
export async function requireConsent(
  db: Db,
  studentIds: readonly string[],
  scope: 'all' | readonly string[] = 'all',
) {
  const unique = [...new Set(studentIds)];
  const yes = await consentedIds(db, unique);
  if (unique.some((id) => !yes.has(id))) {
    throw invalid('Có học viên trong ảnh chưa được phụ huynh đồng ý đăng công khai');
  }
  if (
    unique.length &&
    (await db.student.count({
      where: {
        id: { in: unique },
        ...(scope === 'all' ? {} : { branchId: { in: [...scope] } }),
      },
    })) !== unique.length
  ) {
    throw notFound();
  }
}
