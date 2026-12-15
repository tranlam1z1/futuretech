import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import type { ApiEnv } from '@futuretech/backend-core';
import { createPrismaClient, type PrismaClient } from '@futuretech/database';
import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ENV } from '../../env.token.js';
import type { Probes } from './health.service.js';

/** Owns the connections used by readiness and closes them on shutdown. */
@Injectable()
export class Dependencies implements OnApplicationShutdown {
  private readonly prisma: PrismaClient;
  private readonly redis: Redis;
  private readonly s3: S3Client;
  readonly probes: Probes;

  constructor(@Inject(ENV) env: ApiEnv) {
    const logger = new Logger(Dependencies.name);
    this.prisma = createPrismaClient(env.DATABASE_URL);
    this.redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });
    this.redis.on('error', (err) => logger.debug({ err }, 'redis connection error'));
    this.s3 = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY }, // gitleaks:allow (read from env, not a literal)
    });
    this.probes = {
      database: () => this.prisma.$queryRaw`SELECT 1`,
      redis: () => this.redis.ping(),
      storage: () => this.s3.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET })),
    };
  }

  // Runs after the HTTP server closed, so in-flight requests keep their connections.
  async onApplicationShutdown(): Promise<void> {
    await this.prisma.$disconnect();
    this.redis.disconnect();
    this.s3.destroy();
  }
}
