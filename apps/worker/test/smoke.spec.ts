import { loadDotEnv } from '@futuretech/backend-core';
import { type Job, Queue, QueueEvents, Worker } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { processSmoke } from '../src/processors/smoke.js';
import { DEFAULT_JOB_OPTIONS } from '../src/queues.js';
import { createRedis } from '../src/redis.js';

loadDotEnv();
const name = `smoke-test-${randomUUID()}`; // never consumed by a running dev worker
const url = process.env.REDIS_URL ?? '';
const connections = [createRedis(url), createRedis(url), createRedis(url)] as const;
const queue = new Queue(name, { connection: connections[0] });
const worker = new Worker(name, processSmoke, { connection: connections[1] });
const events = new QueueEvents(name, { connection: connections[2] });

beforeAll(async () => {
  await Promise.all([worker.waitUntilReady(), events.waitUntilReady()]);
});
afterAll(async () => {
  await worker.close();
  await events.close();
  await queue.obliterate({ force: true });
  await queue.close();
  connections.forEach((c) => c.disconnect());
});

const run = (failures: number): Promise<Job> =>
  queue.add('ping', { failures }, DEFAULT_JOB_OPTIONS);

describe('smoke queue', () => {
  test('succeeds after a transient failure', async () => {
    const job = await run(1);
    await expect(job.waitUntilFinished(events, 10_000)).resolves.toEqual({ attempt: 2 });
  });

  test('stops after three attempts', async () => {
    const job = await run(99);
    await expect(job.waitUntilFinished(events, 10_000)).rejects.toThrow('attempt 3');
    expect((await queue.getJob(job.id!))?.attemptsMade).toBe(3);
  });
});
