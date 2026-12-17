import {
  type Actor,
  cancelContract,
  confirmContract,
  createContract,
  financeReport,
  getContract,
  listContracts,
  listDiscounts,
  listPriceableCourses,
  listFeePlans,
  listReceivables,
  recordPayment,
  recordRefund,
  refundQuoteFor,
  type RequestMeta,
  saveDiscount,
  saveFeePlan,
} from '@futuretech/backend-core';
import {
  cancelContractSchema,
  confirmContractSchema,
  contractQuerySchema,
  contractDraftSchema,
  discountInputSchema,
  feePlanInputSchema,
  paymentInputSchema,
  receivableQuerySchema,
  refundInputSchema,
  reportQuerySchema,
  updateDiscountSchema,
  updateFeePlanSchema,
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
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = () => Param('id', ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
const Q = (schema: z.ZodType) => Query(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

const planQuery = z.object({ courseId: z.uuid().optional() });

@ApiTags('billing')
@Controller()
export class BillingController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('fee-courses')
  @Require('finance:read')
  courses(@CurrentActor() actor: Actor) {
    return listPriceableCourses(this.ctx, actor);
  }

  @Get('fee-plans')
  @Require('finance:read')
  plans(@CurrentActor() actor: Actor, @Q(planQuery) q: In<typeof planQuery>) {
    return listFeePlans(this.ctx, actor, q);
  }

  @Post('fee-plans')
  @Require('finance:manage')
  @ApiZodBody(feePlanInputSchema)
  addPlan(
    @CurrentActor() actor: Actor,
    @Valid(feePlanInputSchema) body: In<typeof feePlanInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveFeePlan(this.ctx, actor, null, body, meta);
  }

  @Put('fee-plans/:id')
  @Require('finance:manage')
  @ApiZodBody(updateFeePlanSchema)
  editPlan(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateFeePlanSchema) body: In<typeof updateFeePlanSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveFeePlan(this.ctx, actor, id, body, meta);
  }

  @Get('discounts')
  @Require('finance:read')
  discounts(@CurrentActor() actor: Actor) {
    return listDiscounts(this.ctx, actor);
  }

  @Post('discounts')
  @Require('finance:manage')
  @ApiZodBody(discountInputSchema)
  addDiscount(
    @CurrentActor() actor: Actor,
    @Valid(discountInputSchema) body: In<typeof discountInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveDiscount(this.ctx, actor, null, body, meta);
  }

  @Put('discounts/:id')
  @Require('finance:manage')
  @ApiZodBody(updateDiscountSchema)
  editDiscount(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateDiscountSchema) body: In<typeof updateDiscountSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveDiscount(this.ctx, actor, id, body, meta);
  }

  @Get('contracts')
  @Require('finance:read')
  contracts(
    @CurrentActor() actor: Actor,
    @Q(contractQuerySchema) q: In<typeof contractQuerySchema>,
  ) {
    return listContracts(this.ctx, actor, q);
  }

  @Get('contracts/:id')
  @Require('finance:read')
  contract(@CurrentActor() actor: Actor, @Id() id: string) {
    return getContract(this.ctx, actor, id);
  }

  @Post('contracts')
  @Require('finance:manage')
  @ApiZodBody(contractDraftSchema)
  draft(
    @CurrentActor() actor: Actor,
    @Valid(contractDraftSchema) body: In<typeof contractDraftSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createContract(this.ctx, actor, body, meta);
  }

  @Post('contracts/:id/confirm')
  @HttpCode(200)
  @Require('finance:manage')
  @ApiZodBody(confirmContractSchema)
  confirm(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(confirmContractSchema) body: In<typeof confirmContractSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return confirmContract(this.ctx, actor, id, body, meta);
  }

  @Post('contracts/:id/cancel')
  @HttpCode(200)
  @Require('finance:manage')
  @ApiZodBody(cancelContractSchema)
  cancel(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(cancelContractSchema) body: In<typeof cancelContractSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return cancelContract(this.ctx, actor, id, body, meta);
  }

  @Get('receivables')
  @Require('finance:read')
  receivables(
    @CurrentActor() actor: Actor,
    @Q(receivableQuerySchema) q: In<typeof receivableQuerySchema>,
  ) {
    return listReceivables(this.ctx, actor, q);
  }

  @Post('receivables/:id/payments')
  @HttpCode(200)
  @Require('finance:manage')
  @ApiZodBody(paymentInputSchema)
  pay(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(paymentInputSchema) body: In<typeof paymentInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return recordPayment(this.ctx, actor, id, body, meta);
  }

  @Get('receivables/:id/refund-quote')
  @Require('finance:refund')
  refundQuote(@CurrentActor() actor: Actor, @Id() id: string) {
    return refundQuoteFor(this.ctx, actor, id);
  }

  @Post('receivables/:id/refunds')
  @HttpCode(200)
  @Require('finance:refund')
  @ApiZodBody(refundInputSchema)
  refund(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(refundInputSchema) body: In<typeof refundInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return recordRefund(this.ctx, actor, id, body, meta);
  }

  @Get('reports/finance')
  @Require('finance:read')
  finance(@CurrentActor() actor: Actor, @Q(reportQuerySchema) q: In<typeof reportQuerySchema>) {
    return financeReport(this.ctx, actor, q);
  }
}
