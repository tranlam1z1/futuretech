import {
  type Actor,
  channelReport,
  consultantReport,
  dashboard,
  exportStudents,
  importStudents,
  listImportJobs,
  readSheet,
  readWorkbook,
  progressByClass,
  progressOfClass,
  type RequestMeta,
} from '@futuretech/backend-core';
import {
  importStudentsSchema,
  reportQuerySchema,
  sheetLinkSchema,
  workbookSchema,
} from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Require, RequireAny } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const uuid = (value: string | undefined) =>
  value && /^[0-9a-f-]{36}$/i.test(value) ? value : undefined;

@ApiTags('integrations')
@Controller()
export class IntegrationsController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Post('imports/students')
  @HttpCode(200)
  @Require('integrations:manage')
  @ApiZodBody(importStudentsSchema)
  importStudents(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(importStudentsSchema)) body: z.infer<typeof importStudentsSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return importStudents(this.ctx, actor, body, meta);
  }

  @Post('imports/sheet')
  @HttpCode(200)
  @Require('integrations:manage')
  @ApiZodBody(sheetLinkSchema)
  sheet(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(sheetLinkSchema)) body: z.infer<typeof sheetLinkSchema>,
  ) {
    return readSheet(this.ctx, actor, body.url);
  }

  @Post('imports/xlsx')
  @HttpCode(200)
  @Require('integrations:manage')
  @ApiZodBody(workbookSchema)
  workbook(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(workbookSchema)) body: z.infer<typeof workbookSchema>,
  ) {
    return readWorkbook(actor, body.data);
  }

  @Get('imports')
  @Require('integrations:manage')
  jobs(@CurrentActor() actor: Actor) {
    return listImportJobs(this.ctx, actor);
  }

  @Get('exports/students')
  @Require('integrations:manage')
  exportStudents(
    @CurrentActor() actor: Actor,
    @Query('branchId') branchId: string | undefined,
    @Meta() meta: RequestMeta,
  ) {
    return exportStudents(this.ctx, actor, { branchId: uuid(branchId) }, meta);
  }

  @Get('reports/dashboard')
  @Require('reports:read')
  dashboard(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(reportQuerySchema)) query: z.infer<typeof reportQuerySchema>,
  ) {
    return dashboard(this.ctx, actor, query);
  }

  @Get('reports/consultants')
  @Require('reports:read')
  consultants(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(reportQuerySchema)) query: z.infer<typeof reportQuerySchema>,
  ) {
    return consultantReport(this.ctx, actor, query);
  }

  @Get('reports/channels')
  @Require('reports:read')
  channels(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(reportQuerySchema)) query: z.infer<typeof reportQuerySchema>,
  ) {
    return channelReport(this.ctx, actor, query);
  }

  @Get('reports/progress')
  @RequireAny('classes:read', 'schedule:own')
  progress(
    @CurrentActor() actor: Actor,
    @Query('branchId') branchId?: string,
    @Query('courseId') courseId?: string,
  ) {
    return progressByClass(this.ctx, actor, { branchId: uuid(branchId), courseId: uuid(courseId) });
  }

  @Get('classes/:id/progress')
  @RequireAny('classes:read', 'schedule:own')
  classProgress(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return progressOfClass(this.ctx, actor, id);
  }
}
