import { createPrismaClient, type PrismaClient } from '@futuretech/database';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { DomainError } from '../../identity/domain/errors.js';

/** The worker calls whatever address a browser registered, so only real push services pass. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/,
];

export function isPushEndpoint(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const url = new URL(endpoint);
  return (
    url.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    !url.password &&
    PUSH_HOSTS.some((host) => host.test(url.hostname))
  );
}

export async function savePushSubscription(
  ctx: IdentityContext,
  actor: Actor,
  { endpoint, keys }: { endpoint: string; keys: { p256dh: string; auth: string } },
): Promise<void> {
  if (!isPushEndpoint(endpoint)) {
    throw new DomainError('validation', 'VALIDATION', 'Trình duyệt này chưa được hỗ trợ');
  }
  const data = { userId: actor.userId, ...keys };
  // The last account signed in on this browser owns it: the earlier one stops being pushed.
  await ctx.prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, ...data },
    update: data,
  });
}

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const BATCH = 200;
const FRESH_MS = 24 * 3600_000;

/** One attempt per notice. The text stays in the app: a lock screen may be read by anyone. */
async function sendPush(prisma: PrismaClient, vapid: VapidKeys): Promise<number> {
  // Loaded here so that only the worker ever pulls the sender in.
  const { default: webpush } = await import('web-push');
  const rows = await prisma.notification.findMany({
    where: { pushedAt: null, createdAt: { gt: new Date(Date.now() - FRESH_MS) } },
    select: { id: true, userId: true },
    take: BATCH,
  });
  if (rows.length === 0) return 0;
  // Claimed first, so two workers cannot send the same one twice.
  const claimed = await prisma.notification.updateManyAndReturn({
    where: { id: { in: rows.map((r) => r.id) }, pushedAt: null },
    data: { pushedAt: new Date() },
    select: { userId: true },
  });
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: [...new Set(claimed.map((r) => r.userId))] } },
  });
  const payload = JSON.stringify({ title: 'FutureTech', body: 'Bạn có thông báo mới' });
  let sent = 0;
  for (const s of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { timeout: 10_000, vapidDetails: vapid },
      );
      sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status !== 404 && status !== 410) continue;
      await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
    }
  }
  return sent;
}

export function createPushJob(databaseUrl: string, vapid: VapidKeys) {
  const prisma = createPrismaClient(databaseUrl);
  return { run: () => sendPush(prisma, vapid), close: () => prisma.$disconnect() };
}
