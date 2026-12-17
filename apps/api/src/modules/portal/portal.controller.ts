import {
  type Actor,
  childConsents,
  childSchedule,
  getChild,
  getOwnProfile,
  listChildren,
  ownSchedule,
  type RequestMeta,
  setChildConsent,
} from '@futuretech/backend-core';
import { parentConsentInputSchema, scheduleQuerySchema } from '@futuretech/contracts';
import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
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

  @Get('children/:id/consents')
  @Require('children:read')
  consents(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return childConsents(this.dependencies.identity, actor, id);
  }

  /** Q07: a verified parent gives or withdraws consent for public photos of their child. */
  @Put('children/:id/consents/public-media')
  @Require('children:read')
  @ApiZodBody(parentConsentInputSchema)
  setConsent(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(parentConsentInputSchema)) body: { granted: boolean },
    @Meta() meta: RequestMeta,
  ) {
    return setChildConsent(this.dependencies.identity, actor, id, body, meta);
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
