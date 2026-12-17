import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { conflict, findCourse } from './access.js';

/**
 * A new course with the same chapters and lessons, so a syllabus can be adapted without
 * touching the running one. Each lesson starts as a draft of its newest published text.
 * Files are not duplicated: the copied items point at the same library resources.
 */
export async function copyCourse(
  ctx: IdentityContext,
  actor: Actor,
  courseId: string,
  input: { code: string; name: string },
  meta: RequestMeta,
) {
  const source = await findCourse(ctx.prisma, actor, courseId);
  const chapters = await ctx.prisma.chapter.findMany({
    where: { courseId },
    orderBy: { position: 'asc' },
    include: {
      lessons: {
        orderBy: { position: 'asc' },
        include: {
          versions: {
            orderBy: { number: 'desc' },
            include: { items: { orderBy: { position: 'asc' } } },
          },
        },
      },
    },
  });
  try {
    return await ctx.prisma.$transaction(
      async (tx) => {
        const course = await tx.course.create({
          data: {
            programId: source.programId,
            code: input.code,
            name: input.name,
            level: source.level,
            ageMin: source.ageMin,
            ageMax: source.ageMax,
            prerequisiteId: source.prerequisiteId,
          },
        });
        for (const chapter of chapters) {
          const copy = await tx.chapter.create({
            data: { courseId: course.id, title: chapter.title, position: chapter.position },
          });
          for (const lesson of chapter.lessons) {
            const version =
              lesson.versions.find((v) => v.status === 'PUBLISHED') ?? lesson.versions[0];
            await tx.lesson.create({
              data: {
                chapterId: copy.id,
                title: lesson.title,
                position: lesson.position,
                tags: lesson.tags,
                ...(version
                  ? {
                      versions: {
                        create: {
                          number: 1,
                          title: version.title,
                          content: version.content,
                          parts: version.parts,
                          authorId: actor.userId,
                          items: {
                            create: version.items.map((i) => ({
                              position: i.position,
                              kind: i.kind,
                              title: i.title,
                              url: i.url,
                              resourceId: i.resourceId,
                            })),
                          },
                        },
                      },
                    }
                  : {}),
              },
            });
          }
        }
        await recordAudit(tx, meta, {
          actorId: actor.userId,
          action: 'course.copied',
          objectType: 'course',
          objectId: course.id,
          data: { from: courseId },
        });
        return { id: course.id };
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw conflict('DUPLICATE_CODE', 'Mã này đã được dùng');
  }
}
