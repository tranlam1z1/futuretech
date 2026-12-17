import {
  type Actor,
  createPage,
  getCertificateTemplate,
  updateCertificateTemplate,
  getPage,
  getPublicPage,
  getSite,
  listCoursesForPages,
  publicBranches,
  listPages,
  listPublicPages,
  publicSchedule,
  publicSitemap,
  publishPage,
  type RequestMeta,
  unpublishPage,
  updatePage,
  updateSite,
} from '@futuretech/backend-core';
import {
  certificateTemplateSchema,
  createPageSchema,
  pageListQuerySchema,
  publicPageListQuerySchema,
  publicPageQuerySchema,
  publicScheduleQuerySchema,
  publishPageSchema,
  updatePageSchema,
  updateSiteSettingsSchema,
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
import type { z } from 'zod';
import { Public, Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
const Q = (schema: z.ZodType) => Query(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

@ApiTags('cms')
@Controller()
export class CmsController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('public/site')
  @Public()
  site() {
    return getSite(this.ctx);
  }

  @Get('public/branches')
  @Public()
  branches() {
    return publicBranches(this.ctx);
  }

  @Get('public/pages')
  @Public()
  publicList(@Q(publicPageListQuerySchema) query: In<typeof publicPageListQuerySchema>) {
    return listPublicPages(this.ctx, query);
  }

  @Get('public/pages/:slug')
  @Public()
  publicPage(
    @Param('slug') slug: string,
    @Q(publicPageQuerySchema) query: In<typeof publicPageQuerySchema>,
  ) {
    return getPublicPage(this.ctx, slug, query.lang);
  }

  @Get('public/sitemap')
  @Public()
  sitemap() {
    return publicSitemap(this.ctx);
  }

  @Get('public/schedule')
  @Public()
  schedule(@Q(publicScheduleQuerySchema) query: In<typeof publicScheduleQuerySchema>) {
    return publicSchedule(this.ctx, query.branchId);
  }

  @Get('public/certificate-template')
  @Public()
  certificateTemplate() {
    return getCertificateTemplate(this.ctx);
  }

  @Put('certificate-template')
  @Require('curriculum:manage')
  @ApiZodBody(certificateTemplateSchema)
  updateCertificateTemplate(
    @CurrentActor() actor: Actor,
    @Valid(certificateTemplateSchema) body: In<typeof certificateTemplateSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateCertificateTemplate(this.ctx, actor, body, meta);
  }

  @Get('cms/pages')
  @Require('cms:read')
  list(
    @CurrentActor() actor: Actor,
    @Q(pageListQuerySchema) query: In<typeof pageListQuerySchema>,
  ) {
    return listPages(this.ctx, actor, query);
  }

  @Get('cms/courses')
  @Require('cms:read')
  courses(@CurrentActor() actor: Actor) {
    return listCoursesForPages(this.ctx, actor);
  }

  @Get('cms/pages/:id')
  @Require('cms:read')
  detail(@CurrentActor() actor: Actor, @Id() id: string) {
    return getPage(this.ctx, actor, id);
  }

  @Post('cms/pages')
  @Require('cms:author')
  @ApiZodBody(createPageSchema)
  create(
    @CurrentActor() actor: Actor,
    @Valid(createPageSchema) body: In<typeof createPageSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createPage(this.ctx, actor, body, meta);
  }

  @Put('cms/pages/:id')
  @Require('cms:author')
  @ApiZodBody(updatePageSchema)
  update(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updatePageSchema) body: In<typeof updatePageSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updatePage(this.ctx, actor, id, body, meta);
  }

  @Post('cms/pages/:id/publish')
  @Require('cms:publish')
  @HttpCode(200)
  @ApiZodBody(publishPageSchema)
  publish(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(publishPageSchema) body: In<typeof publishPageSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return publishPage(this.ctx, actor, id, body.version, meta);
  }

  @Post('cms/pages/:id/unpublish')
  @Require('cms:publish')
  @HttpCode(200)
  @ApiZodBody(publishPageSchema)
  unpublish(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(publishPageSchema) body: In<typeof publishPageSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return unpublishPage(this.ctx, actor, id, body.version, meta);
  }

  @Put('cms/site')
  @Require('cms:publish')
  @ApiZodBody(updateSiteSettingsSchema)
  updateSite(
    @CurrentActor() actor: Actor,
    @Valid(updateSiteSettingsSchema) body: In<typeof updateSiteSettingsSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateSite(this.ctx, actor, body, meta);
  }
}
