import {
  type Actor,
  applyForJob,
  handleJobApplication,
  listJobApplications,
  checkCertificate,
  completeMedia,
  consentedStudents,
  courseFacts,
  pageExtras,
  restoreRevision,
  savePageMeta,
  createBlock,
  createMedia,
  listBlocks,
  listMedia,
  listPublicBlocks,
  listSubscribers,
  mediaLink,
  type RequestMeta,
  subscribe,
  updateBlock,
} from '@futuretech/backend-core';
import {
  blockInputSchema,
  blockQuerySchema,
  createMediaSchema,
  jobApplicationInputSchema,
  pageMetaSchema,
  subscribeSchema,
  updateBlockSchema,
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
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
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

const FORMS_PER_HOUR = 30;
const LOOKUPS_PER_HOUR = 60;
const APPLICATIONS_PER_HOUR = 5;

/** Website showcase: content blocks, media, newsletter and certificate lookup. */
@ApiTags('showcase')
@Controller()
export class ShowcaseController {
  constructor(
    @Inject(Dependencies) private readonly dependencies: Dependencies,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  private get storage() {
    return this.dependencies.storage;
  }

  @Get('public/blocks')
  @Public()
  publicBlocks(@Q(blockQuerySchema) query: In<typeof blockQuerySchema>) {
    return listPublicBlocks(this.ctx, query.kind);
  }

  @Get('public/media/:id')
  @Public()
  async publicMedia(@Id() id: string, @Res() res: Response) {
    res.redirect(302, await mediaLink(this.ctx, this.storage, id));
  }

  @Post('public/subscribers')
  @Public()
  @HttpCode(202)
  @ApiZodBody(subscribeSchema)
  async subscribe(
    @Valid(subscribeSchema) body: In<typeof subscribeSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.limiter.hit(`subscribe:${meta.ip ?? 'unknown'}`, FORMS_PER_HOUR, 3600);
    await subscribe(this.ctx, body.email);
    return { ok: true };
  }

  @Post('public/job-applications')
  @Public()
  @HttpCode(202)
  @ApiZodBody(jobApplicationInputSchema)
  async apply(
    @Valid(jobApplicationInputSchema) body: In<typeof jobApplicationInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.limiter.hit(`apply:${meta.ip ?? 'unknown'}`, APPLICATIONS_PER_HOUR, 3600);
    await applyForJob(this.ctx, body);
    return { ok: true };
  }

  @Get('job-applications')
  @Require('hr:manage')
  jobApplications(@CurrentActor() actor: Actor) {
    return listJobApplications(this.ctx, actor);
  }

  @Post('job-applications/:id/handled')
  @Require('hr:manage')
  @HttpCode(200)
  handled(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return handleJobApplication(this.ctx, actor, id, meta);
  }

  @Get('public/certificates/:code')
  @Public()
  async certificate(@Param('code') code: string, @Meta() meta: RequestMeta) {
    await this.limiter.hit(`certificate:${meta.ip ?? 'unknown'}`, LOOKUPS_PER_HOUR, 3600);
    return checkCertificate(this.ctx, code.slice(0, 40));
  }

  @Get('public/courses/:slug/facts')
  @Public()
  facts(@Param('slug') slug: string) {
    return courseFacts(this.ctx, slug);
  }

  @Get('cms/pages/:id/extras')
  @Require('cms:read')
  extras(@CurrentActor() actor: Actor, @Id() id: string) {
    return pageExtras(this.ctx, actor, id);
  }

  @Put('cms/pages/:id/extras')
  @Require('cms:publish')
  @ApiZodBody(pageMetaSchema)
  saveExtras(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(pageMetaSchema) body: In<typeof pageMetaSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return savePageMeta(this.ctx, actor, id, body, meta);
  }

  @Post('cms/pages/:id/revisions/:revisionId/restore')
  @Require('cms:author')
  @HttpCode(200)
  restore(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Id('revisionId') revisionId: string,
    @Meta() meta: RequestMeta,
  ) {
    return restoreRevision(this.ctx, actor, id, revisionId, meta);
  }

  @Get('cms/blocks')
  @Require('cms:read')
  blocks(@CurrentActor() actor: Actor, @Q(blockQuerySchema) query: In<typeof blockQuerySchema>) {
    return listBlocks(this.ctx, actor, query.kind);
  }

  @Post('cms/blocks')
  @Require('cms:author')
  @ApiZodBody(blockInputSchema)
  addBlock(
    @CurrentActor() actor: Actor,
    @Valid(blockInputSchema) body: In<typeof blockInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createBlock(this.ctx, actor, body, meta);
  }

  @Put('cms/blocks/:id')
  @Require('cms:author')
  @ApiZodBody(updateBlockSchema)
  editBlock(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateBlockSchema) body: In<typeof updateBlockSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateBlock(this.ctx, actor, id, body, meta);
  }

  /** Q07: children an editor may tag in a public photo (parents agreed). */
  @Get('cms/consented-students')
  @Require('cms:author')
  consented(@CurrentActor() actor: Actor, @Query('q') q?: string) {
    return consentedStudents(this.ctx, actor, String(q ?? '').slice(0, 100));
  }

  @Get('cms/media')
  @Require('cms:read')
  media(@CurrentActor() actor: Actor) {
    return listMedia(this.ctx, actor);
  }

  @Get('cms/media/:id/file')
  @Require('cms:read')
  async mediaFile(@CurrentActor() actor: Actor, @Id() id: string, @Res() res: Response) {
    res.redirect(302, await mediaLink(this.ctx, this.storage, id, actor));
  }

  @Post('cms/media')
  @Require('cms:author')
  @ApiZodBody(createMediaSchema)
  addMedia(
    @CurrentActor() actor: Actor,
    @Valid(createMediaSchema) body: In<typeof createMediaSchema>,
  ) {
    return createMedia(this.ctx, this.storage, actor, body);
  }

  @Post('cms/media/:id/complete')
  @Require('cms:author')
  @HttpCode(204)
  complete(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return completeMedia(this.ctx, this.storage, actor, id, meta);
  }

  @Get('cms/subscribers')
  @Require('cms:publish')
  subscribers(@CurrentActor() actor: Actor) {
    return listSubscribers(this.ctx, actor);
  }
}
