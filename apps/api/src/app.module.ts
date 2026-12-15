import { type ApiEnv, logRedactPaths } from '@futuretech/backend-core';
import { type DynamicModule, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { requestId } from './common/request-id.js';
import { ENV } from './env.token.js';
import { Dependencies } from './modules/health/dependencies.js';
import { HealthController } from './modules/health/health.controller.js';
import { HealthService, PROBES } from './modules/health/health.service.js';

@Module({})
export class AppModule {
  static register(env: ApiEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [
        LoggerModule.forRoot({
          pinoHttp: {
            level: env.LOG_LEVEL,
            genReqId: requestId,
            redact: logRedactPaths,
            // Query strings can carry tokens or phone numbers: log the path only.
            serializers: {
              req: (req: { id: unknown; method: string; url: string }) => ({
                id: req.id,
                method: req.method,
                url: req.url.split('?')[0],
              }),
              res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
            },
          },
        }),
      ],
      controllers: [HealthController],
      providers: [
        { provide: ENV, useValue: env },
        Dependencies,
        {
          provide: PROBES,
          inject: [Dependencies],
          useFactory: (dependencies: Dependencies) => dependencies.probes,
        },
        HealthService,
      ],
    };
  }
}
