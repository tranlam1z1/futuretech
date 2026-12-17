import { createHash, createHmac, randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import type { PrismaClient } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';

const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');
const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');

function requireAdmin(actor: Actor) {
  if (requireScope(actor, 'integrations:manage') !== 'all') throw notFound();
}

export async function developerSettings(ctx: IdentityContext, actor: Actor) {
  requireAdmin(actor);
  const [keys, webhooks] = await Promise.all([
    ctx.prisma.apiKey.findMany({ orderBy: { createdAt: 'desc' } }),
    ctx.prisma.webhook.findMany({ orderBy: { createdAt: 'desc' } }),
  ]);
  return {
    keys: keys.map((k) => ({
      id: k.id,
      name: k.name,
      createdAt: k.createdAt.toISOString(),
      revokedAt: k.revokedAt?.toISOString() ?? null,
    })),
    webhooks: webhooks.map((w) => ({
      id: w.id,
      url: w.url,
      active: w.active,
      lastError: w.lastError,
    })),
  };
}

async function audit(
  ctx: IdentityContext,
  actor: Actor,
  meta: RequestMeta,
  action: string,
  id: string,
) {
  await recordAudit(ctx.prisma, meta, {
    actorId: actor.userId,
    action,
    objectType: 'integration',
    objectId: id,
  });
}

export async function createApiKey(
  ctx: IdentityContext,
  actor: Actor,
  name: string,
  meta: RequestMeta,
) {
  requireAdmin(actor);
  const secret = `ft_${randomBytes(32).toString('base64url')}`;
  const row = await ctx.prisma.apiKey.create({
    data: { name, hash: hashKey(secret), createdBy: actor.userId },
  });
  await audit(ctx, actor, meta, 'integration.api_key_created', row.id);
  return { secret };
}

export async function revokeApiKey(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  requireAdmin(actor);
  await ctx.prisma.apiKey.updateMany({
    where: { id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await audit(ctx, actor, meta, 'integration.api_key_revoked', id);
  return developerSettings(ctx, actor);
}

export async function requireApiKey(ctx: IdentityContext, key: string | undefined) {
  const row = key
    ? await ctx.prisma.apiKey.findFirst({ where: { hash: hashKey(key), revokedAt: null } })
    : null;
  if (!row) throw new DomainError('unauthenticated', 'BAD_API_KEY', 'API key không hợp lệ');
}

export async function createWebhook(
  ctx: IdentityContext,
  actor: Actor,
  url: string,
  meta: RequestMeta,
) {
  requireAdmin(actor);
  const secret = `whsec_${randomBytes(32).toString('base64url')}`;
  const row = await ctx.prisma.webhook.create({ data: { url, secret } });
  await audit(ctx, actor, meta, 'integration.webhook_created', row.id);
  return { secret };
}

export async function toggleWebhook(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  requireAdmin(actor);
  const row = await ctx.prisma.webhook.findUnique({ where: { id } });
  if (!row) throw notFound();
  await ctx.prisma.webhook.update({
    where: { id },
    // Switching back on starts from now: nothing is replayed.
    data: { active: !row.active, cursor: new Date(), lastError: null },
  });
  await audit(ctx, actor, meta, 'integration.webhook_toggled', id);
  return developerSettings(ctx, actor);
}

/** Loopback, private, link-local and other non-public ranges. */
export function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || b === 0)) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const v6 = address.toLowerCase();
  // Anything starting with "::" (unspecified, loopback, IPv4-mapped and IPv4-compatible),
  // NAT64, 6to4 and local forms: refused whole rather than parsed. No public address does.
  return /^(::|64:ff9b:|2002:|f[cd]|fe[89a-f]|ff)/.test(v6);
}

const refused = () => new Error('Địa chỉ nội bộ bị từ chối');

/** Resolves and checks in one step, so the socket connects to the address that was checked. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true }).then(
    (addresses) => {
      const first = addresses[0];
      if (!first || addresses.some((a) => isPrivateAddress(a.address))) {
        callback(refused(), '', 0);
      } else if (options.all) {
        callback(null, addresses);
      } else {
        callback(null, first.address, first.family);
      }
    },
    (error: NodeJS.ErrnoException) => callback(error, '', 0),
  );
};

/** POSTs to a public https address only and returns the status. Redirects are not followed. */
function postPublic(url: string, headers: Record<string, string>, body: string) {
  return new Promise<number>((resolve, reject) => {
    const target = new URL(url);
    if (target.protocol !== 'https:') throw new Error('Chỉ gửi qua https');
    // A literal address never reaches the lookup.
    const host = target.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) && isPrivateAddress(host)) throw refused();
    const outgoing = request(
      target,
      { method: 'POST', headers, lookup: publicLookup, signal: AbortSignal.timeout(10_000) },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    outgoing.on('error', reject);
    outgoing.end(body);
  });
}

/** Events a webhook hears about. Ids only: no personal data leaves through here. */
const EVENTS = [
  { event: 'lead.created', field: 'leadIds', model: 'lead', at: 'createdAt' },
  { event: 'student.created', field: 'studentIds', model: 'student', at: 'createdAt' },
  { event: 'enrollment.created', field: 'enrollmentIds', model: 'enrollment', at: 'startedAt' },
  { event: 'payment.recorded', field: 'paymentIds', model: 'payment', at: 'createdAt' },
] as const;
const BATCH = 100;
/** A row is dated before its transaction commits, so very new ones wait for the next run. */
export const SETTLE_MS = 60_000;

/**
 * The oldest unsent events of every kind: one batch, stretched over rows sharing the last
 * moment, because the cursor is a time and would otherwise pass them.
 */
export async function pendingEvents(prisma: PrismaClient, since: Date, until: Date) {
  const found = await Promise.all(
    EVENTS.map(async ({ event, field, model, at }) => {
      // Four models with the same two columns; Prisma has no shared delegate type for them.
      const delegate = prisma[model] as unknown as {
        findMany(args: object): Promise<({ id: string } & Record<typeof at, Date>)[]>;
      };
      const select = { id: true, [at]: true };
      let rows = await delegate.findMany({
        where: { [at]: { gt: since, lte: until } },
        select,
        orderBy: { [at]: 'asc' },
        take: BATCH,
      });
      const edge = rows.length === BATCH ? rows.at(-1)![at] : null;
      if (edge) {
        const tied = await delegate.findMany({ where: { [at]: edge }, select });
        rows = [...rows.filter((row) => row[at] < edge), ...tied];
      }
      return rows.map((row) => ({ event, field, id: row.id, at: row[at] }));
    }),
  );
  const all = found.flat().sort((a, b) => a.at.getTime() - b.at.getTime());
  const last = all[BATCH - 1];
  return last ? all.filter((item) => item.at <= last.at) : all;
}

async function send(hook: { url: string; secret: string }, payload: object) {
  const body = JSON.stringify(payload);
  const status = await postPublic(
    hook.url,
    {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(body)),
      'x-futuretech-signature': createHmac('sha256', hook.secret).update(body).digest('hex'),
    },
    body,
  );
  if (status < 200 || status >= 300) throw new Error(`HTTP ${status}`);
}

/**
 * For the worker: tells each webhook what happened since its cursor. Delivery is at least
 * once; the cursor moves only after the receiver answers 2xx to every request of the batch.
 */
export async function deliverWebhooks(prisma: PrismaClient, now = new Date()) {
  const until = new Date(now.getTime() - SETTLE_MS);
  const hooks = await prisma.webhook.findMany({ where: { active: true } });
  let delivered = 0;
  for (const hook of hooks) {
    const items = await pendingEvents(prisma, hook.cursor, until);
    const last = items.at(-1);
    if (!last) continue;
    try {
      // One request per kind, so a receiver of `lead.created` sees the shape it always had.
      for (const { event, field } of EVENTS) {
        const ids = items.filter((i) => i.event === event).map((i) => i.id);
        if (ids.length > 0) await send(hook, { event, [field]: ids });
      }
      await prisma.webhook.update({
        where: { id: hook.id },
        data: { cursor: last.at, lastError: null },
      });
      delivered += 1;
    } catch (error) {
      await prisma.webhook.update({
        where: { id: hook.id },
        data: { lastError: (error as Error).message.slice(0, 300) },
      });
    }
  }
  return delivered;
}
