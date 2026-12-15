import {
  type Actor,
  childSchedule,
  getChild,
  getOwnProfile,
  listChildren,
  ownSchedule,
} from '@futuretech/backend-core';
import { scheduleQuerySchema } from '@futuretech/contracts';
import { Controller, Get, Inject, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor } from '../../common/request-context.js';
import { ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

@ApiTags('portal')
@Controller('me')
export class PortalController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  @Get('children')
  @Require('children:read')
  children(@CurrentActor() actor: Actor) {
    return listChildren(this.dependencies.identity, actor);
  }

  @Get('children/:id')
  @Require('children:read')
  child(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return getChild(this.dependencies.identity, actor, id);
  }

  @Get('children/:id/schedule')
  @Require('children:read')
  async childSchedule(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodPipe(scheduleQuerySchema)) range: { from: string; to: string },
  ) {
    // The same object rule as the profile: a verified link to this very account.
    await getChild(this.dependencies.identity, actor, id);
    return childSchedule(this.dependencies.identity, id, range);
  }

  @Get('student/schedule')
  @Require('self:read')
  ownSchedule(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(scheduleQuerySchema)) range: { from: string; to: string },
  ) {
    return ownSchedule(this.dependencies.identity, actor, range);
  }

  @Get('student')
  @Require('self:read')
  self(@CurrentActor() actor: Actor) {
    return getOwnProfile(this.dependencies.identity, actor);
  }
}
