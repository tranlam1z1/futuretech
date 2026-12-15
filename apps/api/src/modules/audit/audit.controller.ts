import { type Actor, listAuditEvents } from '@futuretech/backend-core';
import { type AuditQuery, auditQuerySchema } from '@futuretech/contracts';
import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor } from '../../common/request-context.js';
import { ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

@ApiTags('audit')
@Controller('audit-events')
export class AuditController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  @Get()
  @Require('audit:read')
  list(@CurrentActor() actor: Actor, @Query(new ZodPipe(auditQuerySchema)) query: AuditQuery) {
    return listAuditEvents(this.dependencies.identity, actor, query);
  }
}
