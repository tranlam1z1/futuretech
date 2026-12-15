import {
  type Actor,
  attachInOrder,
  attachLesson,
  createHost,
  getSessionLesson,
  listHosts,
  type RequestMeta,
  saveProgress,
  sessionFileUrl,
  teacherDashboard,
  updateHost,
} from '@futuretech/backend-core';
import {
  attachLessonSchema,
  hostInputSchema,
  progressSchema,
  updateHostSchema,
} from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Require, RequireAny } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

@ApiTags('teaching')
@Controller()
export class TeachingController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Put('sessions/:id/lesson')
  @Require('classes:manage')
  @ApiZodBody(attachLessonSchema)
  attach(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(attachLessonSchema) body: In<typeof attachLessonSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return attachLesson(this.ctx, actor, id, body.lessonId, meta);
  }

  @Post('classes/:id/lessons/auto')
  @Require('classes:manage')
  @HttpCode(200)
  attachInOrder(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return attachInOrder(this.ctx, actor, id, meta);
  }

  @Get('sessions/:id/lesson')
  @RequireAny('classes:read', 'schedule:own')
  lesson(@CurrentActor() actor: Actor, @Id() id: string) {
    return getSessionLesson(this.ctx, actor, id);
  }

  @Get('sessions/:id/lesson/files/:resourceId')
  @RequireAny('classes:read', 'schedule:own')
  file(@CurrentActor() actor: Actor, @Id() id: string, @Id('resourceId') resourceId: string) {
    return sessionFileUrl(this.ctx, this.dependencies.storage, actor, id, resourceId);
  }

  @Put('sessions/:id/lesson/progress')
  @Require('schedule:own')
  @ApiZodBody(progressSchema)
  progress(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(progressSchema) body: In<typeof progressSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveProgress(this.ctx, actor, id, body, meta);
  }

  @Get('teacher/dashboard')
  @Require('schedule:own')
  dashboard(@CurrentActor() actor: Actor) {
    return teacherDashboard(this.ctx, actor);
  }

  @Get('allowed-hosts')
  @Require('integrations:manage')
  hosts() {
    return listHosts(this.ctx);
  }

  @Post('allowed-hosts')
  @Require('integrations:manage')
  @ApiZodBody(hostInputSchema)
  createHost(
    @CurrentActor() actor: Actor,
    @Valid(hostInputSchema) body: In<typeof hostInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createHost(this.ctx, actor, body, meta);
  }

  @Patch('allowed-hosts/:id')
  @Require('integrations:manage')
  @ApiZodBody(updateHostSchema)
  updateHost(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateHostSchema) body: In<typeof updateHostSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateHost(this.ctx, actor, id, body, meta);
  }
}
