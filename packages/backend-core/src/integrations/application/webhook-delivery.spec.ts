import { createHmac } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Delivery to a receiver that answers. The real code refuses every local address, so the
 * network edge (DNS and https) is replaced here; everything above it is the real code.
 */
const net = vi.hoisted(() => ({
  addresses: [{ address: '93.184.216.34', family: 4 }],
  status: 200,
  sent: [] as { url: string; headers: Record<string, string>; body: string }[],
}));

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => net.addresses),
}));

vi.mock('node:https', () => ({
  request: vi.fn(
    (
      url: URL,
      options: {
        headers: Record<string, string>;
        lookup: (h: string, o: object, cb: (e: Error | null) => void) => void;
      },
      onResponse: (r: { statusCode: number; resume(): void }) => void,
    ) => {
      const outgoing = new EventEmitter() as EventEmitter & { end(body: string): void };
      outgoing.end = (body: string) => {
        // The socket would resolve the host through the given lookup first.
        options.lookup(url.hostname, {}, (error) => {
          if (error) return outgoing.emit('error', error);
          net.sent.push({ url: url.toString(), headers: options.headers, body });
          onResponse({ statusCode: net.status, resume: () => undefined });
        });
      };
      return outgoing;
    },
  ),
}));

const { deliverWebhooks } = await import('./developer.js');

const NOW = new Date('2026-12-17T10:00:00Z');
const at = (minutesAgo: number) => new Date(NOW.getTime() - minutesAgo * 60_000);

function fakePrisma(hook: { cursor: Date }) {
  const updates: { cursor?: Date; lastError: string | null }[] = [];
  const rows = (at: string, items: { id: string; time: Date }[]) => ({
    findMany: async ({ where }: { where: Record<string, { gt: Date; lte: Date } | Date> }) => {
      const want = where[at]!;
      return items
        .filter((i) =>
          want instanceof Date
            ? i.time.getTime() === want.getTime()
            : i.time > want.gt && i.time <= want.lte,
        )
        .map((i) => ({ id: i.id, [at]: i.time }));
    },
  });
  const prisma = {
    webhook: {
      findMany: async () => [
        { id: 'w1', url: 'https://hooks.example.com/in', secret: 'whsec_test', ...hook },
      ],
      update: async ({ data }: { data: { cursor?: Date; lastError: string | null } }) => {
        updates.push(data);
        return data;
      },
    },
    lead: rows('createdAt', [
      { id: 'lead-1', time: at(10) },
      { id: 'lead-2', time: at(5) },
    ]),
    student: rows('createdAt', [{ id: 'student-1', time: at(8) }]),
    enrollment: rows('startedAt', []),
    payment: rows('createdAt', [{ id: 'too-new', time: at(0.5) }]),
  };
  return { prisma: prisma as unknown as Parameters<typeof deliverWebhooks>[0], updates };
}

beforeEach(() => {
  net.addresses = [{ address: '93.184.216.34', family: 4 }];
  net.status = 200;
  net.sent = [];
});

describe('deliverWebhooks to a public receiver', () => {
  it('sends one signed request per kind of event and moves the cursor', async () => {
    const { prisma, updates } = fakePrisma({ cursor: at(60) });
    expect(await deliverWebhooks(prisma, NOW)).toBe(1);
    expect(net.sent.map((s) => JSON.parse(s.body))).toEqual([
      { event: 'lead.created', leadIds: ['lead-1', 'lead-2'] },
      { event: 'student.created', studentIds: ['student-1'] },
    ]);
    for (const s of net.sent) {
      expect(s.url).toBe('https://hooks.example.com/in');
      expect(s.headers['content-type']).toBe('application/json');
      expect(s.headers['x-futuretech-signature']).toBe(
        createHmac('sha256', 'whsec_test').update(s.body).digest('hex'),
      );
    }
    // The payment of 30 seconds ago waits: its transaction may not have committed yet.
    expect(updates).toEqual([{ cursor: at(5), lastError: null }]);
  });

  it('keeps the cursor and the error when the receiver fails', async () => {
    net.status = 500;
    const { prisma, updates } = fakePrisma({ cursor: at(60) });
    expect(await deliverWebhooks(prisma, NOW)).toBe(0);
    expect(updates).toEqual([{ lastError: 'HTTP 500' }]);
  });

  it('refuses a public name that resolves to a private address', async () => {
    net.addresses = [{ address: '10.0.0.5', family: 4 }];
    const { prisma, updates } = fakePrisma({ cursor: at(60) });
    expect(await deliverWebhooks(prisma, NOW)).toBe(0);
    expect(net.sent).toEqual([]);
    expect(updates).toEqual([{ lastError: 'Địa chỉ nội bộ bị từ chối' }]);
  });

  it('sends nothing when no event happened since the cursor', async () => {
    const { prisma, updates } = fakePrisma({ cursor: at(4) });
    expect(await deliverWebhooks(prisma, NOW)).toBe(0);
    expect(net.sent).toEqual([]);
    expect(updates).toEqual([]);
  });
});
