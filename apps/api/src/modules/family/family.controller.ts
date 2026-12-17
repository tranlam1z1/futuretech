import {
  type Actor,
  childAchievements,
  childFees,
  childMessages,
  childRecord,
  listSurveys,
  openMaterial,
  ownAchievements,
  ownMaterials,
  sendFromParent,
  sendFromStaff,
  studentMessages,
  submitSurvey,
} from '@futuretech/backend-core';
import { studentMessageInputSchema, surveySchema } from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Require, RequireAny } from '../../common/access.decorators.js';
import { CurrentActor } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);

/** What families see beyond the profile and timetable. Object rules live in the use cases. */
@ApiTags('family')
@Controller()
export class FamilyController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('me/student/materials')
  @Require('self:read')
  materials(@CurrentActor() actor: Actor) {
    return ownMaterials(this.ctx, actor);
  }

  @Post('me/student/materials/:sessionId/items/:itemId/open')
  @Require('self:read')
  @HttpCode(200)
  open(
    @CurrentActor() actor: Actor,
    @Id('sessionId') sessionId: string,
    @Id('itemId') itemId: string,
  ) {
    return openMaterial(this.ctx, this.dependencies.storage, actor, sessionId, itemId);
  }

  @Get('me/student/achievements')
  @Require('self:read')
  achievements(@CurrentActor() actor: Actor) {
    return ownAchievements(this.ctx, actor);
  }

  @Get('me/children/:id/achievements')
  @Require('children:read')
  childAchievements(@CurrentActor() actor: Actor, @Id() id: string) {
    return childAchievements(this.ctx, actor, id);
  }

  @Get('me/children/:id/fees')
  @Require('children:read')
  fees(@CurrentActor() actor: Actor, @Id() id: string) {
    return childFees(this.ctx, actor, id);
  }

  @Get('me/children/:id/record')
  @Require('children:read')
  record(@CurrentActor() actor: Actor, @Id() id: string) {
    return childRecord(this.ctx, actor, id);
  }

  @Post('me/children/:id/survey')
  @Require('children:read')
  @HttpCode(204)
  @ApiZodBody(surveySchema)
  survey(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(surveySchema)) body: z.infer<typeof surveySchema>,
  ) {
    return submitSurvey(this.ctx, actor, id, body);
  }

  @Get('me/children/:id/messages')
  @Require('children:read')
  childMessages(@CurrentActor() actor: Actor, @Id() id: string) {
    return childMessages(this.ctx, actor, id);
  }

  @Post('me/children/:id/messages')
  @Require('children:read')
  @ApiZodBody(studentMessageInputSchema)
  sendFromParent(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(studentMessageInputSchema))
    body: z.infer<typeof studentMessageInputSchema>,
  ) {
    return sendFromParent(this.ctx, actor, id, body);
  }

  @Get('students/:id/messages')
  @RequireAny('assessment:work', 'classes:manage')
  studentMessages(@CurrentActor() actor: Actor, @Id() id: string) {
    return studentMessages(this.ctx, actor, id);
  }

  @Post('students/:id/messages')
  @RequireAny('assessment:work', 'classes:manage')
  @ApiZodBody(studentMessageInputSchema)
  sendFromStaff(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(studentMessageInputSchema))
    body: z.infer<typeof studentMessageInputSchema>,
  ) {
    return sendFromStaff(this.ctx, actor, id, body);
  }

  @Get('surveys')
  @Require('support:work')
  surveys(@CurrentActor() actor: Actor) {
    return listSurveys(this.ctx, actor);
  }
}
