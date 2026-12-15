import 'reflect-metadata';
import type { ApiEnv } from '@futuretech/backend-core';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { ServerResponse } from 'node:http';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';

export async function createApp(env: ApiEnv): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(env), {
    bufferLogs: true,
  });
  // A lesson may hold 200,000 characters, several bytes each in Vietnamese.
  app.useBodyParser('json', { limit: '1mb' });
  app.useLogger(app.get(Logger));
  app.use(helmet());
  // Only a configured proxy may name the client; the Next.js dev proxy passes headers through.
  app.getHttpAdapter().getInstance().set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use((_req: unknown, res: ServerResponse, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();

  // Same origin through the reverse proxy (ADR-003), so CORS stays off.
  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('FutureTech API').setVersion('1').build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config));
  }
  return app;
}
