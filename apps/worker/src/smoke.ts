/** Enqueues one job and waits for a running worker to finish it. */
import { loadDotEnv, parseEnv, workerEnvSchema } from '@futuretech/backend-core';
import { Queue, QueueEvents } from 'bullmq';
import { DEFAULT_JOB_OPTIONS, SMOKE_QUEUE } from './queues.js';
import { createRedis } from './redis.js';

loadDotEnv();
const env = parseEnv(workerEnvSchema, process.env);
const connection = createRedis(env.REDIS_URL);
const queue = new Queue(SMOKE_QUEUE, { connection });
const events = new QueueEvents(SMOKE_QUEUE, { connection: createRedis(env.REDIS_URL) });

try {
  await events.waitUntilReady();
  const job = await queue.add('ping', {}, DEFAULT_JOB_OPTIONS);
  const result = await job.waitUntilFinished(events, 15_000);
  process.stdout.write(`smoke ok: job ${job.id} ${JSON.stringify(result)}\n`);
} catch (error) {
  process.stderr.write(`smoke failed: ${(error as Error).message}\n`);
  process.exitCode = 1;
} finally {
  await events.close();
  await queue.close();
  connection.disconnect();
  process.exit();
}
