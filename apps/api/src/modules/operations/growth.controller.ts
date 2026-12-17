import {
  type Actor,
  attachmentLink,
  completeAttachment,
  createAttachment,
  createRoutingRule,
  listRoutingRules,
  removeRoutingRule,
  createTrialSlot,
  listTrialSlots,
  publicTrialSlots,
  setTrialSlotActive,
  discountHints,
  exportPayments,
  getLeadExtras,
  kpiReport,
  leadSegments,
  listTransfers,
  csvToXlsx,
  listStageLabels,
  saveStageLabel,
  listWorkflowRules,
  reconcile,
  type RequestMeta,
  saveReferral,
  saveWorkflowRule,
  setKpiTarget,
} from '@futuretech/backend-core';
import {
  createAttachmentSchema,
  kpiQuerySchema,
  kpiTargetSchema,
  reconcileSchema,
  routingRuleInputSchema,
  referralSchema,
  stageLabelInputSchema,
  trialSlotActiveSchema,
  trialSlotInputSchema,
  workflowRuleSchema,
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
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Public, Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
const Q = (schema: z.ZodType) => Query(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

/** Lead extras, automation, KPI targets and bookkeeping helpers. */
@ApiTags('growth')
@Controller()
export class GrowthController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  private get storage() {
    return this.dependencies.storage;
  }

  @Get('lead-routing-rules')
  @Require('leads:assign')
  routingRules(@CurrentActor() actor: Actor) {
    return listRoutingRules(this.ctx, actor);
  }

  @Post('lead-routing-rules')
  @Require('leads:assign')
  @ApiZodBody(routingRuleInputSchema)
  addRoutingRule(
    @CurrentActor() actor: Actor,
    @Valid(routingRuleInputSchema) body: In<typeof routingRuleInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createRoutingRule(this.ctx, actor, body, meta);
  }

  @Post('lead-routing-rules/:id/remove')
  @Require('leads:assign')
  @HttpCode(200)
  dropRoutingRule(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return removeRoutingRule(this.ctx, actor, id, meta);
  }

  @Get('public/trial-slots')
  @Public()
  openSlots() {
    return publicTrialSlots(this.ctx);
  }

  @Get('trial-slots')
  @Require('leads:assign')
  slots(@CurrentActor() actor: Actor) {
    return listTrialSlots(this.ctx, actor);
  }

  @Post('trial-slots')
  @Require('leads:assign')
  @ApiZodBody(trialSlotInputSchema)
  addSlot(
    @CurrentActor() actor: Actor,
    @Valid(trialSlotInputSchema) body: In<typeof trialSlotInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createTrialSlot(this.ctx, actor, body, meta);
  }

  @Put('trial-slots/:id')
  @Require('leads:assign')
  @ApiZodBody(trialSlotActiveSchema)
  toggleSlot(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(trialSlotActiveSchema) body: In<typeof trialSlotActiveSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return setTrialSlotActive(this.ctx, actor, id, body.active, meta);
  }

  @Get('lead-extras/:id')
  @Require('leads:read')
  extras(@CurrentActor() actor: Actor, @Id() id: string) {
    return getLeadExtras(this.ctx, actor, id);
  }

  @Put('lead-extras/:id/referral')
  @Require('leads:work')
  @ApiZodBody(referralSchema)
  referral(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(referralSchema) body: In<typeof referralSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveReferral(this.ctx, actor, id, body, meta);
  }

  @Post('lead-extras/:id/attachments')
  @Require('leads:work')
  @ApiZodBody(createAttachmentSchema)
  attach(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(createAttachmentSchema) body: In<typeof createAttachmentSchema>,
  ) {
    return createAttachment(this.ctx, this.storage, actor, id, body);
  }

  @Post('lead-attachments/:id/complete')
  @Require('leads:work')
  @HttpCode(204)
  complete(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return completeAttachment(this.ctx, this.storage, actor, id, meta);
  }

  @Get('lead-attachments/:id')
  @Require('leads:read')
  download(@CurrentActor() actor: Actor, @Id() id: string) {
    return attachmentLink(this.ctx, this.storage, actor, id);
  }

  @Get('lead-stage-labels')
  @Require('leads:read')
  stageLabels(@CurrentActor() actor: Actor) {
    return listStageLabels(this.ctx, actor);
  }

  @Put('lead-stage-labels')
  @Require('leads:assign')
  @ApiZodBody(stageLabelInputSchema)
  renameStage(
    @CurrentActor() actor: Actor,
    @Valid(stageLabelInputSchema) body: In<typeof stageLabelInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveStageLabel(this.ctx, actor, body, meta);
  }

  @Get('lead-segments')
  @Require('leads:read')
  segments(@CurrentActor() actor: Actor) {
    return leadSegments(this.ctx, actor);
  }

  @Get('workflow-rules')
  @Require('leads:assign')
  rules(@CurrentActor() actor: Actor) {
    return listWorkflowRules(this.ctx, actor);
  }

  @Post('workflow-rules')
  @Require('leads:assign')
  @ApiZodBody(workflowRuleSchema)
  addRule(
    @CurrentActor() actor: Actor,
    @Valid(workflowRuleSchema) body: In<typeof workflowRuleSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveWorkflowRule(this.ctx, actor, body, meta);
  }

  @Put('workflow-rules/:id')
  @Require('leads:assign')
  @ApiZodBody(workflowRuleSchema)
  editRule(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(workflowRuleSchema) body: In<typeof workflowRuleSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveWorkflowRule(this.ctx, actor, body, meta, id);
  }

  @Get('kpi')
  @Require('reports:read')
  kpi(@CurrentActor() actor: Actor, @Q(kpiQuerySchema) query: In<typeof kpiQuerySchema>) {
    return kpiReport(this.ctx, actor, query.month);
  }

  @Put('kpi')
  @Require('finance:refund')
  @ApiZodBody(kpiTargetSchema)
  target(
    @CurrentActor() actor: Actor,
    @Valid(kpiTargetSchema) body: In<typeof kpiTargetSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return setKpiTarget(this.ctx, actor, body, meta);
  }

  @Post('reconciliation')
  @Require('finance:manage')
  @HttpCode(200)
  @ApiZodBody(reconcileSchema)
  reconcile(
    @CurrentActor() actor: Actor,
    @Valid(reconcileSchema) body: In<typeof reconcileSchema>,
  ) {
    return reconcile(this.ctx, actor, body);
  }

  @Get('payment-export.xlsx')
  @Require('finance:manage')
  async paymentsExcel(
    @CurrentActor() actor: Actor,
    @Q(kpiQuerySchema) query: In<typeof kpiQuerySchema>,
    @Meta() meta: RequestMeta,
  ) {
    const csv = await exportPayments(this.ctx, actor, query.month, meta);
    return new StreamableFile(await csvToXlsx(csv), {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="payments.xlsx"',
    });
  }

  @Get('payment-export')
  @Require('finance:manage')
  @Header('content-type', 'text/csv; charset=utf-8')
  @Header('content-disposition', 'attachment; filename="payments.csv"')
  payments(
    @CurrentActor() actor: Actor,
    @Q(kpiQuerySchema) query: In<typeof kpiQuerySchema>,
    @Meta() meta: RequestMeta,
  ) {
    return exportPayments(this.ctx, actor, query.month, meta);
  }

  @Get('discount-hints/:enrollmentId')
  @Require('finance:manage')
  hints(@CurrentActor() actor: Actor, @Id('enrollmentId') enrollmentId: string) {
    return discountHints(this.ctx, actor, enrollmentId);
  }

  @Get('student-transfers/:id')
  @Require('students:read')
  transfers(@CurrentActor() actor: Actor, @Id() id: string) {
    return listTransfers(this.ctx, actor, id);
  }
}
