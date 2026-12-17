import { apiEnvSchema, hashPassword, parseEnv, type Role } from '@futuretech/backend-core';
import { createPrismaClient, testDatabaseUrl } from '@futuretech/database';
import type { INestApplication } from '@nestjs/common';
import { Redis } from 'ioredis';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv as parseDotEnv } from 'node:util';
import request from 'supertest';
import { createApp } from '../src/create-app.js';

// Jest sandboxes process.env, so process.loadEnvFile() is invisible here: read the file instead.
// Jest runs with the workspace as the working directory.
const dotEnv = existsSync('../../.env') ? parseDotEnv(readFileSync('../../.env', 'utf8')) : {};
const source = { ...dotEnv, ...process.env, LOG_LEVEL: 'silent' } as Record<string, string>;
export const env = parseEnv(apiEnvSchema, {
  ...source,
  DATABASE_URL: testDatabaseUrl(source.DATABASE_URL ?? ''),
});

export const PASSWORD = 'synthetic-password-123';
export const ORIGIN = new URL(env.APP_ORIGIN).origin;
export const COOKIE = 'ft_session';

export async function startApp(overrides: Partial<typeof env> = {}) {
  const app: INestApplication = await createApp({ ...env, ...overrides });
  await app.init();
  const prisma = createPrismaClient(env.DATABASE_URL);
  const redis = new Redis(env.REDIS_URL);
  return {
    app,
    prisma,
    server: app.getHttpServer() as Parameters<typeof request>[0],
    async clearRateLimits() {
      const keys = await redis.keys('rl:*');
      if (keys.length > 0) await redis.del(...keys);
    },
    async stop() {
      await app.close();
      await prisma.$disconnect();
      redis.disconnect();
    },
  };
}
export type Harness = Awaited<ReturnType<typeof startApp>>;

export interface UserOptions {
  grants?: { role: Role; branchId?: string }[];
  mustChangePassword?: boolean;
  disabled?: boolean;
}

export interface TestUser {
  id: string;
  email: string;
  phone: string;
}

export async function createUser(h: Harness, options: UserOptions = {}): Promise<TestUser> {
  const email = `${randomUUID()}@example.test`;
  const phone = `+849${String(randomInt(10_000_000, 99_999_999))}`;
  const user = await h.prisma.user.create({
    data: {
      name: 'Người dùng giả lập',
      email,
      phone,
      passwordHash: await hashPassword(PASSWORD),
      mustChangePassword: options.mustChangePassword ?? false,
      disabledAt: options.disabled ? new Date() : null,
      grants: { create: options.grants ?? [] },
    },
  });
  return { id: user.id, email, phone };
}

/** A supertest request carrying the browser's Origin and, optionally, a session. */
export function call(
  h: Harness,
  method: 'get' | 'post' | 'put' | 'patch',
  path: string,
  cookie?: string,
) {
  const test = request(h.server)[method](`/api/v1${path}`).set('Origin', ORIGIN);
  return cookie ? test.set('Cookie', cookie) : test;
}

/** `name=value` of the session cookie in a response. */
export function sessionCookie(res: request.Response): string {
  const header = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const found = header.find((value) => value.startsWith(`${COOKIE}=`));
  if (!found)
    throw new Error(`No session cookie (HTTP ${res.status}: ${JSON.stringify(res.body)})`);
  return found.split(';')[0]!;
}

export async function signIn(h: Harness, identifier: string, password = PASSWORD) {
  const res = await call(h, 'post', '/auth/login').send({ identifier, password }).expect(200);
  return sessionCookie(res);
}

export const signInAs = (h: Harness, user: { email: string }) => signIn(h, user.email);
