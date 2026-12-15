import { ServiceUnavailableException } from '@nestjs/common';
import { HealthService, type Probes } from './health.service.js';

const up: Probes = {
  database: async () => 1,
  redis: async () => 'PONG',
  storage: async () => ({}),
};

describe('HealthService.readiness', () => {
  it('is ok when every dependency answers', async () => {
    await expect(new HealthService(up).readiness()).resolves.toMatchObject({ status: 'ok' });
  });

  it('reports which dependency is down without leaking the reason', async () => {
    const probes = { ...up, redis: () => Promise.reject(new Error('ECONNREFUSED 10.0.0.5')) };
    const error = await new HealthService(probes).readiness().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    const body = (error as ServiceUnavailableException).getResponse();
    expect(body).toEqual({
      details: [
        { dependency: 'database', status: 'up' },
        { dependency: 'redis', status: 'down' },
        { dependency: 'storage', status: 'up' },
      ],
    });
  });

  it('treats a hanging dependency as down', async () => {
    const probes = { ...up, database: () => new Promise<never>(() => {}) };
    await expect(new HealthService(probes).readiness()).rejects.toThrow(
      ServiceUnavailableException,
    );
  }, 5_000);
});
