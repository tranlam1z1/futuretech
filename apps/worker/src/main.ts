import {
  createPushJob,
  createReminderJob,
  createRetentionJob,
  loadDotEnv,
  logRedactPaths,
  parseEnv,
  workerEnvSchema,
} from '@futuretech/backend-core';
import { Worker } from 'bullmq';
import { pino } from 'pino';
import { processSmoke } from './processors/smoke.js';
import { SMOKE_QUEUE } from './queues.js';
import { createRedis } from './redis.js';

loadDotEnv();
const env = parseEnv(workerEnvSchema, process.env);
const log = pino({ level: env.LOG_LEVEL, redact: logRedactPaths, name: 'worker' });
const connection = createRedis(env.REDIS_URL);

const worker = new Worker(SMOKE_QUEUE, processSmoke, { connection });
worker.on('ready', () => log.info({ queue: SMOKE_QUEUE }, 'worker ready'));
worker.on('completed', (job) => log.info({ jobId: job.id }, 'job completed'));
worker.on('failed', (job, err) =>
  log.warn({ jobId: job?.id, attemptsMade: job?.attemptsMade, err }, 'job attempt failed'),
);
worker.on('error', (err) => log.error({ err }, 'worker error'));

const REMINDER_INTERVAL_MS = 15 * 60_000;
const reminders = createReminderJob(env.DATABASE_URL);
// Safe to repeat or run on several workers: every notice has a unique key per recipient.
const remind = () =>
  reminders
    .run()
    .then((sent) => log.info({ sent }, 'reminders done'))
    .catch((err: unknown) => log.error({ err }, 'reminders failed'));
void remind();
setInterval(() => void remind(), REMINDER_INTERVAL_MS).unref();

const PUSH_INTERVAL_MS = 60_000;
const push =
  env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT
    ? createPushJob(env.DATABASE_URL, {
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY,
        subject: env.VAPID_SUBJECT,
      })
    : null;
if (push) {
  setInterval(
    () => void push.run().catch((err: unknown) => log.error({ err }, 'push failed')),
    PUSH_INTERVAL_MS,
  ).unref();
}

const RETENTION_INTERVAL_MS = 24 * 60 * 60_000;
const retention = createRetentionJob(env.DATABASE_URL, {
  applicationDays: env.APPLICATION_RETENTION_DAYS,
});
// Idempotent: deleting what is already gone deletes nothing.
const purge = () =>
  retention
    .run()
    .then((deleted) => log.info({ deleted }, 'retention done'))
    .catch((err: unknown) => log.error({ err }, 'retention failed'));
void purge();
setInterval(() => void purge(), RETENTION_INTERVAL_MS).unref();

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function shutdown(signal: string): Promise<void> {
  log.info({ signal }, 'shutting down');
  // close() hangs when Redis is unreachable.
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  try {
    await worker.close(); // waits for the active job
    await connection.quit();
    await reminders.close();
    await retention.close();
    await push?.close();
    process.exit(0);
  } catch (err) {
    log.error({ err }, 'shutdown failed');
    process.exit(1);
  }
}
process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));
