import { HeadBucketCommand, type S3Client } from '@aws-sdk/client-s3';
import type { ApiEnv, IdentityContext, Storage } from '@futuretech/backend-core';
import { createPrismaClient, type PrismaClient } from '@futuretech/database';
import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ENV } from '../env.token.js';
import type { Probes } from '../modules/health/health.service.js';
import { createS3, createStorage } from './storage.js';

/** Owns every external connection and closes them on shutdown. */
@Injectable()
export class Dependencies implements OnApplicationShutdown {
  readonly prisma: PrismaClient;
  readonly redis: Redis;
  private readonly s3: S3Client;
  readonly probes: Probes;
  readonly identity: IdentityContext;
  readonly storage: Storage;

  constructor(@Inject(ENV) env: ApiEnv) {
    const logger = new Logger(Dependencies.name);
    this.prisma = createPrismaClient(env.DATABASE_URL);
    this.redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });
    this.redis.on('error', (err) => logger.debug({ err }, 'redis connection error'));
    this.s3 = createS3(env);
    this.storage = createStorage(env, this.s3);
    this.identity = {
      prisma: this.prisma,
      mfaKey: Buffer.from(env.MFA_ENCRYPTION_KEY, 'base64'),
    };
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
