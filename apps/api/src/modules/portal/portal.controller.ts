import { type Actor, getChild, getOwnProfile, listChildren } from '@futuretech/backend-core';
import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor } from '../../common/request-context.js';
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

  @Get('student')
  @Require('self:read')
  self(@CurrentActor() actor: Actor) {
    return getOwnProfile(this.dependencies.identity, actor);
  }
}
