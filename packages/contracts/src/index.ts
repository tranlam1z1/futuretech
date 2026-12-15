import { z } from 'zod';

export const dependencyNames = ['database', 'redis', 'storage'] as const;
export type DependencyName = (typeof dependencyNames)[number];

/** `GET /api/v1/health/ready` success body. */
export const readinessSchema = z.object({
  status: z.literal('ok'),
  checks: z.object({ database: z.literal('up'), redis: z.literal('up'), storage: z.literal('up') }),
});
export type Readiness = z.infer<typeof readinessSchema>;

/** Error envelope of every API failure (architecture §7). */
export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  requestId: z.string(),
  details: z.array(z.unknown()),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
