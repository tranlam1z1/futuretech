import type { Job } from 'bullmq';

export interface SmokeData {
  /** Attempts that must fail before the job succeeds; used to prove retry. */
  failures?: number;
}

export async function processSmoke(job: Job<SmokeData>): Promise<{ attempt: number }> {
  const attempt = job.attemptsMade + 1;
  if (attempt <= (job.data.failures ?? 0)) throw new Error(`Smoke failure on attempt ${attempt}`);
  return { attempt };
}
