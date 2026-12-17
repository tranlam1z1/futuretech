import { describe, expect, it } from 'vitest';
import { isPrivateAddress, pendingEvents } from './developer.js';

type Where = Record<string, Date | { gt: Date; lte: Date }>;

/** Behaves like the two queries used: a time range with a limit, or one exact moment. */
const table = (at: string, times: number[]) => ({
  findMany: async ({ where, take }: { where: Where; take?: number }) => {
    const want = where[at]!;
    return times
      .map((time, i) => ({ id: `${at}${time}-${i}`, [at]: new Date(time) }))
      .filter((row) => {
        const time = (row[at] as Date).getTime();
        return want instanceof Date
          ? time === want.getTime()
          : time > want.gt.getTime() && time <= want.lte.getTime();
      })
      .slice(0, take);
  },
});
const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

const events = (leads: number[], students: number[] = [], enrollments: number[] = []) =>
  pendingEvents(
    {
      lead: table('createdAt', leads),
      student: table('createdAt', students),
      enrollment: table('startedAt', enrollments),
      payment: table('createdAt', []),
    } as unknown as Parameters<typeof pendingEvents>[0],
    new Date(0),
    new Date(1000),
  );

describe('pendingEvents', () => {
  it('takes the oldest batch across kinds, so the cursor never passes an unsent event', async () => {
    const found = await events(range(2, 100), range(200, 5), [1]);
    expect(found).toHaveLength(100);
    expect(found[0]!.event).toBe('enrollment.created');
    expect(found.every((e) => e.event !== 'student.created')).toBe(true);
    expect(found.at(-1)!.at.getTime()).toBe(100);
  });

  it('keeps together every row of the moment at the edge of the batch', async () => {
    const found = await events([...range(1, 99), 100, 100, 100], [100]);
    expect(found).toHaveLength(103);
    expect(found.at(-1)!.at.getTime()).toBe(100);
  });

  it('leaves rows too new to be sure every earlier one is committed', async () => {
    expect(await events([999, 1000, 1001])).toHaveLength(2);
  });
});

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '169.254.169.254',
    '198.18.0.1',
    '::1',
    'fec0::1',
    '::7f00:1',
    '::ffff:7f00:1',
  ])('refuses %s', (address) => expect(isPrivateAddress(address)).toBe(true));
  it.each(['8.8.8.8', '2606:4700::1111'])('allows %s', (address) =>
    expect(isPrivateAddress(address)).toBe(false),
  );
});
