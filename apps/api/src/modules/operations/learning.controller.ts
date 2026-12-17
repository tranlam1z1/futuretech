import {
  type Actor,
  advanceRound,
  publicCompetitions,
  requestReenrollment,
  childSuggestions,
  createApiKey,
  createJoinCode,
  createWebhook,
  developerSettings,
  joinByCode,
  listCompetitions,
  listRubrics,
  ownSuggestions,
  publicSchedule,
  type RequestMeta,
  requireApiKey,
  revokeApiKey,
  saveCompetition,
  saveRubric,
  scoreEntry,
  submitEntry,
  savePushSubscription,
  submitPublicLead,
  toggleWebhook,
  listPublicPages,
} from '@futuretech/backend-core';
import {
  advanceRoundSchema,
  apiKeyInputSchema,
  reenrollSchema,
  competitionSchema,
  entrySchema,
  joinClassSchema,
  publicLeadSchema,
  pushSubscriptionSchema,
  rubricTemplateSchema,
  scoreSchema,
  webhookInputSchema,
} from '@futuretech/contracts';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Authenticated, Public, Require } from '../../common/access.decorators.js';
import { RateLimiter } from '../../common/rate-limit.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

const JOIN_PER_HOUR = 20;

/** Learning paths, class codes, rubrics, competitions and the open API. */
@ApiTags('learning')
@Controller()
export class LearningController {
  constructor(
    @Inject(Dependencies) private readonly dependencies: Dependencies,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('me/student/suggestions')
  @Require('self:read')
  suggestions(@CurrentActor() actor: Actor) {
    return ownSuggestions(this.ctx, actor);
  }

  @Get('me/children/:id/suggestions')
  @Require('children:read')
  childSuggestions(@CurrentActor() actor: Actor, @Id() id: string) {
    return childSuggestions(this.ctx, actor, id);
  }

  @Post('me/children/:id/reenroll')
  @Require('children:read')
  @HttpCode(204)
  @ApiZodBody(reenrollSchema)
  async reenroll(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(reenrollSchema) body: In<typeof reenrollSchema>,
  ) {
    await requestReenrollment(this.ctx, actor, id, body.courseId);
  }

  @Post('competitions/:id/advance')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(advanceRoundSchema)
  advance(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(advanceRoundSchema) body: In<typeof advanceRoundSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return advanceRound(this.ctx, actor, id, body, meta);
  }

  @Get('public/competitions')
  @Public()
  publicCompetitions() {
    return publicCompetitions(this.ctx);
  }

  @Post('me/student/join-class')
  @Require('self:read')
  @HttpCode(204)
  @ApiZodBody(joinClassSchema)
  async join(
    @CurrentActor() actor: Actor,
    @Valid(joinClassSchema) body: In<typeof joinClassSchema>,
  ) {
    // Codes are short: guessing has to be slow.
    await this.limiter.hit(`join:${actor.userId}`, JOIN_PER_HOUR, 3600);
    await joinByCode(this.ctx, actor, body.code);
  }

  @Post('classes/:id/join-code')
  @Require('assessment:work')
  joinCode(@CurrentActor() actor: Actor, @Id() id: string) {
    return createJoinCode(this.ctx, actor, id);
  }

  @Get('courses/:id/rubrics')
  @Require('assessment:work')
  rubrics(@CurrentActor() actor: Actor, @Id() id: string) {
    return listRubrics(this.ctx, actor, id);
  }

  @Put('courses/:id/rubrics')
  @Require('assessment:work')
  @ApiZodBody(rubricTemplateSchema)
  saveRubric(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(rubricTemplateSchema) body: In<typeof rubricTemplateSchema>,
  ) {
    return saveRubric(this.ctx, actor, id, body);
  }

  // Judges and pupils share these; the use case decides what each may see or change.
  @Get('competitions')
  @Authenticated()
  competitions(@CurrentActor() actor: Actor) {
    return listCompetitions(this.ctx, actor);
  }

  @Post('competitions')
  @Require('classes:manage')
  @ApiZodBody(competitionSchema)
  addCompetition(
    @CurrentActor() actor: Actor,
    @Valid(competitionSchema) body: In<typeof competitionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveCompetition(this.ctx, actor, body, meta);
  }

  @Put('competitions/:id')
  @Require('classes:manage')
  @ApiZodBody(competitionSchema)
  editCompetition(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(competitionSchema) body: In<typeof competitionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveCompetition(this.ctx, actor, body, meta, id);
  }

  @Put('competitions/:id/entry')
  @Require('self:read')
  @ApiZodBody(entrySchema)
  entry(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(entrySchema) body: In<typeof entrySchema>,
  ) {
    return submitEntry(this.ctx, actor, id, body);
  }

  @Put('competition-entries/:id/score')
  @Require('classes:manage')
  @ApiZodBody(scoreSchema)
  score(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(scoreSchema) body: In<typeof scoreSchema>,
  ) {
    return scoreEntry(this.ctx, actor, id, body.score);
  }

  @Get('developer')
  @Require('integrations:manage')
  developer(@CurrentActor() actor: Actor) {
    return developerSettings(this.ctx, actor);
  }

  @Post('developer/keys')
  @Require('integrations:manage')
  @ApiZodBody(apiKeyInputSchema)
  addKey(
    @CurrentActor() actor: Actor,
    @Valid(apiKeyInputSchema) body: In<typeof apiKeyInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createApiKey(this.ctx, actor, body.name, meta);
  }

  @Post('developer/keys/:id/revoke')
  @Require('integrations:manage')
  @HttpCode(200)
  revoke(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return revokeApiKey(this.ctx, actor, id, meta);
  }

  @Post('developer/webhooks')
  @Require('integrations:manage')
  @ApiZodBody(webhookInputSchema)
  addWebhook(
    @CurrentActor() actor: Actor,
    @Valid(webhookInputSchema) body: In<typeof webhookInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createWebhook(this.ctx, actor, body.url, meta);
  }

  @Post('developer/webhooks/:id/toggle')
  @Require('integrations:manage')
  @HttpCode(200)
  toggle(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return toggleWebhook(this.ctx, actor, id, meta);
  }

  // Open API: no session, a key in the header instead.
  @Get('open/courses')
  @Public()
  async openCourses(@Headers('x-api-key') key: string | undefined) {
    await requireApiKey(this.ctx, key);
    return listPublicPages(this.ctx, { kind: 'COURSE', page: 1, pageSize: 100 });
  }

  @Get('open/schedule')
  @Public()
  async openSchedule(@Headers('x-api-key') key: string | undefined) {
    await requireApiKey(this.ctx, key);
    return publicSchedule(this.ctx);
  }

  /** Public keys only: the browser needs them before it can use either feature. */
  @Get('public/keys')
  @Public()
  keys() {
    const { RECAPTCHA_SITE_KEY, VAPID_PUBLIC_KEY } = this.dependencies.env;
    return { captcha: RECAPTCHA_SITE_KEY || null, push: VAPID_PUBLIC_KEY || null };
  }

  @Post('me/push')
  @Authenticated()
  @HttpCode(204)
  @ApiZodBody(pushSubscriptionSchema)
  subscribe(
    @CurrentActor() actor: Actor,
    @Valid(pushSubscriptionSchema) body: In<typeof pushSubscriptionSchema>,
  ) {
    return savePushSubscription(this.ctx, actor, body);
  }

  @Post('open/leads')
  @Public()
  @HttpCode(202)
  @ApiZodBody(publicLeadSchema)
  async openLead(
    @Headers('x-api-key') key: string | undefined,
    @Valid(publicLeadSchema) body: In<typeof publicLeadSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await requireApiKey(this.ctx, key);
    await submitPublicLead(this.ctx, body, meta);
    return { ok: true };
  }
}
