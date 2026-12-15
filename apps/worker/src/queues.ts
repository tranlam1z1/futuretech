import type { JobsOptions } from 'bullmq';

export const SMOKE_QUEUE = 'smoke';

/** Bounded retry with backoff (architecture ADR-005). */
export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 200 },
  removeOnComplete: 100,
  removeOnFail: 500,
};
