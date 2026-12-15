import { describe, expect, test } from 'vitest';
import { apiEnvSchema, parseEnv, workerEnvSchema } from './env.js';

const valid = {
  NODE_ENV: 'development',
  APP_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
  REDIS_URL: 'redis://localhost:6379',
  S3_ENDPOINT: 'http://localhost:8333',
  S3_BUCKET: 'bucket',
  S3_ACCESS_KEY: 'key',
  S3_SECRET_KEY: 'super-secret-value',
  MFA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
};

describe('parseEnv', () => {
  test('applies defaults to a valid environment', () => {
    expect(parseEnv(apiEnvSchema, valid)).toMatchObject({
      API_PORT: 3001,
      NODE_ENV: 'development',
    });
  });

  test('requires NODE_ENV so a forgotten one cannot mean development', () => {
    const rest = { ...valid, NODE_ENV: undefined };
    expect(() => parseEnv(apiEnvSchema, rest)).toThrow(/NODE_ENV/);
  });

  test('requires a 256-bit MFA key', () => {
    const run = () => parseEnv(apiEnvSchema, { ...valid, MFA_ENCRYPTION_KEY: 'c2hvcnQ=' });
    expect(run).toThrow(/MFA_ENCRYPTION_KEY/);
  });

  test('rejects the sample MFA key in production', () => {
    const sample = Buffer.from('local-dev-only-change-me-32bytes').toString('base64');
    expect(() =>
      parseEnv(apiEnvSchema, { ...valid, NODE_ENV: 'production', MFA_ENCRYPTION_KEY: sample }),
    ).toThrow(/MFA_ENCRYPTION_KEY/);
  });

  const production = {
    ...valid,
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://example.vn',
    TRUST_PROXY_HOPS: '1',
  };

  test('accepts a complete production environment', () => {
    expect(parseEnv(apiEnvSchema, production).TRUST_PROXY_HOPS).toBe(1);
  });

  test('requires https in production, or the session cookie loses Secure', () => {
    const run = () => parseEnv(apiEnvSchema, { ...production, APP_ORIGIN: 'http://example.vn' });
    expect(run).toThrow(/APP_ORIGIN/);
  });

  test('requires the reverse proxy to be declared in production', () => {
    const run = () => parseEnv(apiEnvSchema, { ...production, TRUST_PROXY_HOPS: undefined });
    expect(run).toThrow(/TRUST_PROXY_HOPS/);
  });

  test('limits requests per address, 300 a minute by default', () => {
    expect(parseEnv(apiEnvSchema, valid).RATE_LIMIT_PER_MINUTE).toBe(300);
    expect(
      parseEnv(apiEnvSchema, { ...valid, RATE_LIMIT_PER_MINUTE: '5000' }).RATE_LIMIT_PER_MINUTE,
    ).toBe(5000);
    expect(() => parseEnv(apiEnvSchema, { ...valid, RATE_LIMIT_PER_MINUTE: '0' })).toThrow(
      /RATE_LIMIT_PER_MINUTE/,
    );
  });

  test('names the missing variable', () => {
    expect(() => parseEnv(workerEnvSchema, {})).toThrow(/REDIS_URL/);
  });

  test('does not echo secret values in the error', () => {
    const run = () => parseEnv(apiEnvSchema, { ...valid, DATABASE_URL: 'mysql://u:hunter2@h/db' });
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).not.toThrow(/hunter2/);
  });

  test('rejects sample credentials in production', () => {
    expect(() =>
      parseEnv(apiEnvSchema, {
        ...valid,
        NODE_ENV: 'production',
        S3_SECRET_KEY: 'local-dev-only-change-me',
      }),
    ).toThrow(/S3_SECRET_KEY/);
  });
});
