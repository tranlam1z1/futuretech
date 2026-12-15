import { apiEnvSchema, parseEnv } from '@futuretech/backend-core';
import { apiErrorSchema, readinessSchema } from '@futuretech/contracts';
import type { INestApplication } from '@nestjs/common';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv as parseDotEnv } from 'node:util';
import request from 'supertest';
import { createApp } from '../src/create-app.js';

// Jest sandboxes process.env, so process.loadEnvFile() is invisible here: read the file instead.
// Jest runs with the workspace as the working directory.
const dotEnv = existsSync('../../.env') ? parseDotEnv(readFileSync('../../.env', 'utf8')) : {};

describe('API foundation (real PostgreSQL, Redis, object storage)', () => {
  let app: INestApplication;
  let server: Parameters<typeof request>[0];

  beforeAll(async () => {
    const source = { ...dotEnv, ...process.env, LOG_LEVEL: 'silent' };
    app = await createApp(parseEnv(apiEnvSchema, source));
    await app.init();
    server = app.getHttpServer();
  });
  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health/live', async () => {
    await request(server).get('/api/v1/health/live').expect(200, { status: 'ok' });
  });

  it('GET /api/v1/health/ready reports every dependency up', async () => {
    const res = await request(server).get('/api/v1/health/ready').expect(200);
    expect(readinessSchema.parse(res.body).checks).toEqual({
      database: 'up',
      redis: 'up',
      storage: 'up',
    });
  });

  it('answers unknown routes with the error envelope', async () => {
    const res = await request(server).get('/api/v1/nope').expect(404);
    const body = apiErrorSchema.parse(res.body);
    expect(body.code).toBe('NOT_FOUND');
    expect(body.requestId).toBe(res.headers['x-request-id']);
  });

  it('keeps a safe caller request ID and replaces an unsafe one', async () => {
    const safe = await request(server).get('/api/v1/health/live').set('x-request-id', 'abc-12345');
    expect(safe.headers['x-request-id']).toBe('abc-12345');
    const unsafe = await request(server).get('/api/v1/health/live').set('x-request-id', 'a b"{}');
    expect(unsafe.headers['x-request-id']).not.toBe('a b"{}');
  });

  it('turns a malformed body into 400, not 500', async () => {
    const res = await request(server)
      .post('/api/v1/health/live')
      .set('content-type', 'application/json')
      .send('{broken')
      .expect(400);
    expect(apiErrorSchema.parse(res.body).code).toBe('VALIDATION_FAILED');
  });

  it('publishes the OpenAPI document', async () => {
    const res = await request(server).get('/api/docs-json').expect(200);
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining(['/api/v1/health/live', '/api/v1/health/ready']),
    );
  });
});
