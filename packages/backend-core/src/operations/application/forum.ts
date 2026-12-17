import type { ForumPostInput } from '@futuretech/contracts';
import type { Prisma } from '@futuretech/database';
import { visibleClasses } from '../../academic/application/access.js';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { branchScope } from '../../identity/domain/access.js';
import { invalid, notFound } from './common.js';

/** Staff and teachers who see the class moderate it; a student needs a live enrolment. */
function moderated(actor: Actor): Prisma.SchoolClassWhereInput | null {
  return branchScope(actor.grants, 'assessment:work') === null ? null : visibleClasses(actor);
}

const enrolled = (actor: Actor): Prisma.SchoolClassWhereInput => ({
  enrollments: { some: { status: 'ACTIVE', student: { userId: actor.userId } } },
});

async function access(ctx: IdentityContext, actor: Actor, classId: string) {
  const scope = moderated(actor);
  if (scope) {
    const seen = await ctx.prisma.schoolClass.findFirst({
      where: { AND: [{ id: classId }, scope] },
    });
    if (seen) return { canModerate: true };
  }
  if (await ctx.prisma.schoolClass.findFirst({ where: { id: classId, ...enrolled(actor) } })) {
    return { canModerate: false };
  }
  throw notFound();
}

export async function myForumClasses(ctx: IdentityContext, actor: Actor) {
  const scope = moderated(actor);
  const rows = await ctx.prisma.schoolClass.findMany({
    where: { active: true, ...(scope ? { AND: [scope] } : enrolled(actor)) },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
    take: 200,
  });
  return { items: rows };
}

export async function listForum(ctx: IdentityContext, actor: Actor, classId: string) {
  const { canModerate } = await access(ctx, actor, classId);
  const visible = canModerate ? {} : { hidden: false };
  const rows = await ctx.prisma.forumPost.findMany({
    where: { classId, parentId: null, ...visible },
    include: { replies: { where: visible, orderBy: { createdAt: 'asc' } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const users = await ctx.prisma.user.findMany({
    where: { id: { in: rows.flatMap((r) => [r.authorId, ...r.replies.map((x) => x.authorId)]) } },
    select: { id: true, name: true },
  });
  const view = (p: (typeof rows)[number]['replies'][number]) => ({
    id: p.id,
    authorName: users.find((u) => u.id === p.authorId)?.name ?? '—',
    body: p.body,
    hidden: p.hidden,
    createdAt: p.createdAt.toISOString(),
  });
  return { canModerate, items: rows.map((r) => ({ ...view(r), replies: r.replies.map(view) })) };
}

export async function addForumPost(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  input: ForumPostInput,
) {
  await access(ctx, actor, classId);
  let askedBy: string | undefined;
  if (input.parentId) {
    const parent = await ctx.prisma.forumPost.findFirst({
      where: { id: input.parentId, classId, parentId: null, hidden: false },
    });
    if (!parent) throw invalid('Câu hỏi không còn để trả lời');
    askedBy = parent.authorId;
  }
  await ctx.prisma.$transaction(async (tx) => {
    const post = await tx.forumPost.create({
      data: { classId, authorId: actor.userId, body: input.body, parentId: input.parentId },
    });
    if (askedBy && askedBy !== actor.userId) {
      await tx.notification.create({
        data: {
          userId: askedBy,
          kind: 'ANNOUNCEMENT',
          title: 'Câu hỏi của bạn có trả lời mới',
          // No excerpt: a moderator may still hide the reply.
          body: 'Mở mục hỏi đáp của lớp để xem.',
          dedupeKey: `forum:${post.id}`,
        },
      });
    }
  });
  return listForum(ctx, actor, classId);
}

export async function hideForumPost(
  ctx: IdentityContext,
  actor: Actor,
  postId: string,
  hidden: boolean,
) {
  const post = await ctx.prisma.forumPost.findUnique({ where: { id: postId } });
  if (!post) throw notFound();
  if (!(await access(ctx, actor, post.classId)).canModerate) throw notFound();
  await ctx.prisma.forumPost.update({ where: { id: postId }, data: { hidden } });
  return listForum(ctx, actor, post.classId);
}
