import type { Prisma } from '@futuretech/database';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { day, notFound, studentCode } from './students.js';

export interface ChildRecord {
  id: string;
  code: string;
  name: string;
  birthDate: string;
  school: string | null;
  grade: string | null;
  branchName: string;
}

const include = { branch: { select: { name: true } } } as const;
type Row = Prisma.StudentGetPayload<{ include: typeof include }>;

/** No internal notes leave through the portal. */
const view = (row: Row): ChildRecord => ({
  id: row.id,
  code: studentCode(row.number),
  name: row.name,
  birthDate: day(row.birthDate),
  school: row.school,
  grade: row.grade,
  branchName: row.branch.name,
});

/** The object rule of the parent portal: a verified, live link to this very account. */
const childrenOf = (actor: Actor): Prisma.StudentWhereInput => ({
  active: true,
  guardians: {
    some: {
      verifiedAt: { not: null },
      revokedAt: null,
      guardian: { userId: actor.userId },
    },
  },
});

export async function listChildren(ctx: IdentityContext, actor: Actor) {
  const rows = await ctx.prisma.student.findMany({
    where: childrenOf(actor),
    include,
    orderBy: { birthDate: 'asc' },
  });
  return { items: rows.map(view) };
}

export async function getChild(ctx: IdentityContext, actor: Actor, id: string) {
  const row = await ctx.prisma.student.findFirst({
    where: { AND: [{ id }, childrenOf(actor)] },
    include,
  });
  if (!row) throw notFound();
  return view(row);
}

export async function getOwnProfile(ctx: IdentityContext, actor: Actor) {
  const row = await ctx.prisma.student.findFirst({
    where: { userId: actor.userId, active: true },
    include,
  });
  if (!row) throw notFound();
  return view(row);
}
