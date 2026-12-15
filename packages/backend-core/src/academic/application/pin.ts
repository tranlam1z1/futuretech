import type { Db } from '../../identity/application/context.js';

/**
 * From the moment a session starts, it keeps the version it was taught with. A later
 * publication changes the lesson, never a session already taught (BR-04).
 */
export async function pinLesson(db: Db, sessionId: string): Promise<void> {
  const link = await db.sessionLesson.findUnique({ where: { sessionId } });
  if (!link || link.versionId) return;
  const published = await db.lessonVersion.findFirst({
    where: { lessonId: link.lessonId, status: 'PUBLISHED' },
  });
  if (!published) return;
  await db.sessionLesson.update({
    where: { id: link.id },
    data: { versionId: published.id, pinnedAt: new Date() },
  });
}
