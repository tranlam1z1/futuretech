import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';

/** Branch history of a child, for whoever may read the profile where it is now. */
export async function listTransfers(ctx: IdentityContext, actor: Actor, studentId: string) {
  const scope = requireScope(actor, 'students:read');
  const student = await ctx.prisma.student.findUnique({ where: { id: studentId } });
  if (!student || (scope !== 'all' && !scope.includes(student.branchId))) {
    throw new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
  }
  const rows = await ctx.prisma.studentTransfer.findMany({
    where: { studentId },
    orderBy: { createdAt: 'desc' },
  });
  const [branches, users] = await Promise.all([
    ctx.prisma.branch.findMany({ select: { id: true, name: true } }),
    ctx.prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.actorId) } },
      select: { id: true, name: true },
    }),
  ]);
  const nameOf = (list: { id: string; name: string }[], id: string) =>
    list.find((x) => x.id === id)?.name ?? '—';
  return {
    items: rows.map((r) => ({
      from: nameOf(branches, r.fromBranchId),
      to: nameOf(branches, r.toBranchId),
      at: r.createdAt.toISOString(),
      by: nameOf(users, r.actorId),
    })),
  };
}
