import {
  type Actor,
  addNote,
  assignLead,
  bookTrial,
  createLead,
  createTask,
  enrollLead,
  getLead,
  importLeads,
  leadAdmission,
  listAssignees,
  exportLeads,
  listLeads,
  listTasks,
  listTrialSessions,
  listTrials,
  mergeLead,
  moveLead,
  parseLeadCsv,
  recordTrial,
  type RequestMeta,
  setTags,
  setTaskDone,
  studentMatches,
  csvToXlsx,
  requireHuman,
  submitPublicLead,
  updateLead,
} from '@futuretech/backend-core';
import {
  assignLeadSchema,
  bookTrialSchema,
  createLeadSchema,
  createTaskSchema,
  enrollLeadSchema,
  importLeadsSchema,
  leadEventInputSchema,
  leadListQuerySchema,
  mergeLeadSchema,
  moveLeadSchema,
  publicLeadSchema,
  recordTrialSchema,
  studentMatchQuerySchema,
  taskDoneSchema,
  taskQuerySchema,
  tagsSchema,
  trialListQuerySchema,
  updateLeadSchema,
} from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Public, Require } from '../../common/access.decorators.js';
import { RateLimiter } from '../../common/rate-limit.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
const Q = (schema: z.ZodType) => Query(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

/** Forms a person fills on the website: a generous limit for a family, a wall for a script. */
const PUBLIC_FORMS_PER_HOUR = 30;

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@ApiTags('crm')
@Controller()
export class CrmController {
  constructor(
    @Inject(Dependencies) private readonly dependencies: Dependencies,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Post('public/leads')
  @Public()
  @HttpCode(202)
  @ApiZodBody(publicLeadSchema)
  async submit(
    @Valid(publicLeadSchema) body: In<typeof publicLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.limiter.hit(`lead-form:${meta.ip ?? 'unknown'}`, PUBLIC_FORMS_PER_HOUR, 3600);
    const { captchaToken, ...lead } = body;
    await requireHuman(this.dependencies.env.RECAPTCHA_SECRET, captchaToken);
    await submitPublicLead(this.ctx, lead, meta);
    return { ok: true };
  }

  @Get('lead-export.xlsx')
  @Require('leads:assign')
  async exportExcel(@CurrentActor() actor: Actor, @Meta() meta: RequestMeta) {
    return new StreamableFile(await csvToXlsx(await exportLeads(this.ctx, actor, meta)), {
      type: XLSX,
      disposition: 'attachment; filename="leads.xlsx"',
    });
  }

  @Get('lead-export')
  @Require('leads:assign')
  @Header('content-type', 'text/csv; charset=utf-8')
  @Header('content-disposition', 'attachment; filename="leads.csv"')
  export(@CurrentActor() actor: Actor, @Meta() meta: RequestMeta) {
    return exportLeads(this.ctx, actor, meta);
  }

  @Get('leads')
  @Require('leads:read')
  list(
    @CurrentActor() actor: Actor,
    @Q(leadListQuerySchema) query: In<typeof leadListQuerySchema>,
  ) {
    return listLeads(this.ctx, actor, query);
  }

  @Get('leads/assignees')
  @Require('leads:read')
  assignees(@CurrentActor() actor: Actor, @Query('branchId', ParseUUIDPipe) branchId: string) {
    return listAssignees(this.ctx, actor, branchId);
  }

  @Get('leads/trial-sessions')
  @Require('leads:read')
  trialSessions(@CurrentActor() actor: Actor, @Query('branchId', ParseUUIDPipe) branchId: string) {
    return listTrialSessions(this.ctx, actor, branchId);
  }

  @Post('leads')
  @Require('leads:work')
  @ApiZodBody(createLeadSchema)
  create(
    @CurrentActor() actor: Actor,
    @Valid(createLeadSchema) body: In<typeof createLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createLead(this.ctx, actor, body, meta);
  }

  @Post('leads/import')
  @Require('leads:work')
  @HttpCode(200)
  @ApiZodBody(importLeadsSchema)
  async import(
    @CurrentActor() actor: Actor,
    @Valid(importLeadsSchema) body: In<typeof importLeadsSchema>,
    @Meta() meta: RequestMeta,
  ) {
    const parsed = parseLeadCsv(body.csv);
    if (parsed.problems.length > 0) return { created: 0, duplicates: 0, problems: parsed.problems };
    return importLeads(this.ctx, actor, body.branchId, parsed.rows, meta);
  }

  @Get('leads/:id')
  @Require('leads:read')
  detail(@CurrentActor() actor: Actor, @Id() id: string) {
    return getLead(this.ctx, actor, id);
  }

  @Patch('leads/:id')
  @Require('leads:work')
  @ApiZodBody(updateLeadSchema)
  update(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateLeadSchema) body: In<typeof updateLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateLead(this.ctx, actor, id, body, meta);
  }

  @Put('leads/:id/stage')
  @Require('leads:work')
  @ApiZodBody(moveLeadSchema)
  move(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(moveLeadSchema) body: In<typeof moveLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return moveLead(this.ctx, actor, id, body, meta);
  }

  @Put('leads/:id/assignee')
  @Require('leads:assign')
  @ApiZodBody(assignLeadSchema)
  assign(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(assignLeadSchema) body: In<typeof assignLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return assignLead(this.ctx, actor, id, body, meta);
  }

  @Put('leads/:id/tags')
  @Require('leads:work')
  @ApiZodBody(tagsSchema)
  tags(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(tagsSchema) body: In<typeof tagsSchema>,
  ) {
    return setTags(this.ctx, actor, id, body);
  }

  @Post('leads/:id/events')
  @Require('leads:work')
  @ApiZodBody(leadEventInputSchema)
  note(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(leadEventInputSchema) body: In<typeof leadEventInputSchema>,
  ) {
    return addNote(this.ctx, actor, id, body);
  }

  @Post('leads/:id/merge')
  @Require('leads:assign')
  @HttpCode(200)
  @ApiZodBody(mergeLeadSchema)
  merge(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(mergeLeadSchema) body: In<typeof mergeLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return mergeLead(this.ctx, actor, id, body.intoId, meta);
  }

  @Get('leads/:id/student-matches')
  @Require('students:manage')
  matches(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Q(studentMatchQuerySchema) query: In<typeof studentMatchQuerySchema>,
  ) {
    return studentMatches(this.ctx, actor, id, query);
  }

  @Get('leads/:id/admission')
  @Require('leads:read')
  admission(@CurrentActor() actor: Actor, @Id() id: string) {
    return leadAdmission(this.ctx, actor, id);
  }

  @Post('leads/:id/enroll')
  @Require('leads:work')
  @ApiZodBody(enrollLeadSchema)
  enroll(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(enrollLeadSchema) body: In<typeof enrollLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return enrollLead(this.ctx, actor, id, body, meta);
  }

  @Post('leads/:id/trials')
  @Require('leads:work')
  @ApiZodBody(bookTrialSchema)
  book(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(bookTrialSchema) body: In<typeof bookTrialSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return bookTrial(this.ctx, actor, id, body.sessionId, meta);
  }

  @Get('trials')
  @Require('leads:read')
  trials(
    @CurrentActor() actor: Actor,
    @Q(trialListQuerySchema) query: In<typeof trialListQuerySchema>,
  ) {
    return listTrials(this.ctx, actor, query);
  }

  @Put('trials/:id')
  @Require('leads:work')
  @ApiZodBody(recordTrialSchema)
  record(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(recordTrialSchema) body: In<typeof recordTrialSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return recordTrial(this.ctx, actor, id, body, meta);
  }

  @Get('tasks')
  @Require('leads:read')
  tasks(@CurrentActor() actor: Actor, @Q(taskQuerySchema) query: In<typeof taskQuerySchema>) {
    return listTasks(this.ctx, actor, query);
  }

  @Post('tasks')
  @Require('leads:work')
  @ApiZodBody(createTaskSchema)
  addTask(
    @CurrentActor() actor: Actor,
    @Valid(createTaskSchema) body: In<typeof createTaskSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createTask(this.ctx, actor, body, meta);
  }

  @Put('tasks/:id/done')
  @Require('leads:read')
  done(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(taskDoneSchema) body: In<typeof taskDoneSchema>,
  ) {
    return setTaskDone(this.ctx, actor, id, body);
  }
}
