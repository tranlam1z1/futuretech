import { type ApiEnv, logRedactPaths } from '@futuretech/backend-core';
import { type DynamicModule, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { APP_GUARD } from '@nestjs/core';
import { OriginGuard } from './common/origin.guard.js';
import { RateLimiter, RateLimitGuard } from './common/rate-limit.js';
import { requestId } from './common/request-id.js';
import { SessionGuard } from './common/session.guard.js';
import { Dependencies } from './infra/dependencies.js';
import { AcademicController } from './modules/academic/academic.controller.js';
import { AuditController } from './modules/audit/audit.controller.js';
import { BranchesController } from './modules/branches/branches.controller.js';
import { CurriculumController } from './modules/curriculum/curriculum.controller.js';
import { PortalController } from './modules/portal/portal.controller.js';
import { StudentsController } from './modules/students/students.controller.js';
import { CmsController } from './modules/cms/cms.controller.js';
import { LearningController } from './modules/operations/learning.controller.js';
import { GrowthController } from './modules/operations/growth.controller.js';
import { FamilyController } from './modules/family/family.controller.js';
import { OperationsController } from './modules/operations/operations.controller.js';
import { ShowcaseController } from './modules/showcase/showcase.controller.js';
import { CrmController } from './modules/crm/crm.controller.js';
import { AssessmentController } from './modules/assessment/assessment.controller.js';
import { BillingController } from './modules/billing/billing.controller.js';
import { IntegrationsController } from './modules/integrations/integrations.controller.js';
import { TeachingController } from './modules/teaching/teaching.controller.js';
import { UsersController } from './modules/users/users.controller.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { ENV } from './env.token.js';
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
      controllers: [
        HealthController,
        AuthController,
        UsersController,
        BranchesController,
        AuditController,
        StudentsController,
        PortalController,
        CurriculumController,
        AcademicController,
        TeachingController,
        AssessmentController,
        IntegrationsController,
        BillingController,
        CrmController,
        CmsController,
        LearningController,
        GrowthController,
        FamilyController,
        OperationsController,
        ShowcaseController,
      ],
      providers: [
        { provide: ENV, useValue: env },
        Dependencies,
        RateLimiter,
        // Order matters: cheap checks run before any database lookup.
        { provide: APP_GUARD, useClass: RateLimitGuard },
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useClass: SessionGuard },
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
