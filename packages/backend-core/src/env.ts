import { z } from 'zod';

const url = (protocols: RegExp) => z.url({ protocol: protocols });

const base = {
  // No default: a forgotten NODE_ENV must not enable Swagger or accept sample secrets.
  NODE_ENV: z.enum(['development', 'test', 'production']),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  REDIS_URL: url(/^rediss?$/),
};

export const workerEnvSchema = z.object(base);

export const apiEnvSchema = z.object({
  ...base,
  APP_ORIGIN: url(/^https?$/),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: url(/^postgres(ql)?$/),
  S3_ENDPOINT: url(/^https?$/),
  S3_BUCKET: z.string().min(3),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  /** Base64 of 32 bytes: encrypts TOTP secrets at rest. */
  MFA_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be base64 of 32 bytes'),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

/** Sample values from .env.example must never reach production. */
const PLACEHOLDER = /change-me|local-dev/;

export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    // Names and reasons only: values can be secrets.
    const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n  ${problems.join('\n  ')}`);
  }
  if (source.NODE_ENV === 'production') {
    const leaked = Object.entries(result.data as Record<string, unknown>)
      .filter(([name, value]) => {
        const text = String(value);
        const decoded = name === 'MFA_ENCRYPTION_KEY' ? Buffer.from(text, 'base64').toString() : '';
        return PLACEHOLDER.test(text) || PLACEHOLDER.test(decoded);
      })
      .map(([name]) => name);
    if (leaked.length > 0) {
      throw new Error(`Placeholder values are not allowed in production: ${leaked.join(', ')}`);
    }
  }
  return result.data;
}

/** Loads the repository root `.env` when present. Real environment variables win. */
export function loadDotEnv(): void {
  try {
    process.loadEnvFile(new URL('../../../.env', import.meta.url));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
