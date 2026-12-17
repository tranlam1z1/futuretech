import { describe, expect, it } from 'vitest';
import { pendingEvents } from './developer.js';

const rows = (at: string, from: number, count: number) => ({
  findMany: async () =>
    Array.from({ length: count }, (_, i) => ({ id: `${at}${from + i}`, [at]: new Date(from + i) })),
});

describe('pendingEvents', () => {
  it('takes the oldest batch across kinds, so the cursor never passes an unsent event', async () => {
    const prisma = {
      lead: rows('createdAt', 1, 100),
      student: rows('createdAt', 200, 5),
      enrollment: rows('startedAt', 0, 1),
      payment: rows('createdAt', 500, 0),
    } as unknown as Parameters<typeof pendingEvents>[0];
    const found = await pendingEvents(prisma, new Date(0));
    expect(found).toHaveLength(100);
    expect(found[0]!.event).toBe('enrollment.created');
    expect(found.every((e) => e.event !== 'student.created')).toBe(true);
    expect(found.at(-1)!.at.getTime()).toBe(99);
  });
});
