// Exact, case-sensitive keys up to two levels deep: add new secret field names here.
const SENSITIVE_KEYS = [
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'secretAccessKey',
  'apiKey',
  'authorization',
  'cookie',
  'sessionId',
  'otp',
  'phone',
  'email',
  'DATABASE_URL',
];

/** pino `redact.paths`: credentials and personal data never reach logs (architecture §9). */
export const logRedactPaths: string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  ...SENSITIVE_KEYS.flatMap((key) => [key, `*.${key}`, `*.*.${key}`]),
];
