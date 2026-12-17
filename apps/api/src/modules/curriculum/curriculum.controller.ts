import {
  type Actor,
  createChapter,
  copyCourse,
  createCourse,
  createDraft,
  createLesson,
  createProgram,
  discardDraft,
  completeUpload,
  downloadResource,
  getCourse,
  getLesson,
  getVersion,
  listPrograms,
  listTeachers,
  moveVersion,
  type RequestMeta,
  requestUpload,
  saveDraft,
  searchLessons,
  setCourseTeachers,
  updateChapter,
  updateCourse,
  updateLesson,
  updateProgram,
} from '@futuretech/backend-core';
import {
  chapterInputSchema,
  copyCourseSchema,
  courseInputSchema,
  courseTeachersSchema,
  lessonInputSchema,
  lessonQuerySchema,
  programInputSchema,
  publishVersionSchema,
  rejectVersionSchema,
  resourceInputSchema,
  saveVersionSchema,
  updateChapterSchema,
  updateCourseSchema,
  updateLessonSchema,
  updateProgramSchema,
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
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = () => Param('id', ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

@ApiTags('curriculum')
@Controller()
export class CurriculumController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  private get storage() {
    return this.dependencies.storage;
  }

  @Get('programs')
  @Require('curriculum:read')
  programs(@CurrentActor() actor: Actor) {
    return listPrograms(this.ctx, actor);
  }

  @Post('programs')
  @Require('curriculum:manage')
  @ApiZodBody(programInputSchema)
  createProgram(
    @CurrentActor() actor: Actor,
    @Valid(programInputSchema) body: In<typeof programInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createProgram(this.ctx, actor, body, meta);
  }

  @Patch('programs/:id')
  @Require('curriculum:manage')
  @ApiZodBody(updateProgramSchema)
  updateProgram(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateProgramSchema) body: In<typeof updateProgramSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateProgram(this.ctx, actor, id, body, meta);
  }

  @Post('courses')
  @Require('curriculum:manage')
  @ApiZodBody(courseInputSchema)
  createCourse(
    @CurrentActor() actor: Actor,
    @Valid(courseInputSchema) body: In<typeof courseInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createCourse(this.ctx, actor, body, meta);
  }

  @Get('courses/:id')
  @Require('curriculum:read')
  course(@CurrentActor() actor: Actor, @Id() id: string) {
    return getCourse(this.ctx, actor, id);
  }

  @Patch('courses/:id')
  @Require('curriculum:manage')
  @ApiZodBody(updateCourseSchema)
  updateCourse(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateCourseSchema) body: In<typeof updateCourseSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateCourse(this.ctx, actor, id, body, meta);
  }

  @Post('courses/:id/copy')
  @Require('curriculum:manage')
  @ApiZodBody(copyCourseSchema)
  copy(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(copyCourseSchema) body: In<typeof copyCourseSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return copyCourse(this.ctx, actor, id, body, meta);
  }

  @Get('curriculum/teachers')
  @Require('curriculum:manage')
  teachers() {
    return listTeachers(this.ctx);
  }

  @Put('courses/:id/teachers')
  @Require('curriculum:manage')
  @ApiZodBody(courseTeachersSchema)
  setTeachers(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(courseTeachersSchema) body: In<typeof courseTeachersSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return setCourseTeachers(this.ctx, actor, id, body.userIds, meta);
  }

  @Post('courses/:id/chapters')
  @Require('curriculum:manage')
  @ApiZodBody(chapterInputSchema)
  createChapter(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(chapterInputSchema) body: In<typeof chapterInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createChapter(this.ctx, actor, id, body, meta);
  }

  @Patch('chapters/:id')
  @Require('curriculum:manage')
  @HttpCode(204)
  @ApiZodBody(updateChapterSchema)
  updateChapter(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateChapterSchema) body: In<typeof updateChapterSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateChapter(this.ctx, actor, id, body, meta);
  }

  @Post('chapters/:id/lessons')
  @Require('curriculum:author')
  @ApiZodBody(lessonInputSchema)
  createLesson(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(lessonInputSchema) body: In<typeof lessonInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createLesson(this.ctx, actor, id, body, meta);
  }

  @Get('lessons')
  @Require('curriculum:read')
  lessons(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(lessonQuerySchema)) query: In<typeof lessonQuerySchema>,
  ) {
    return searchLessons(this.ctx, actor, query);
  }

  @Get('lessons/:id')
  @Require('curriculum:read')
  lesson(@CurrentActor() actor: Actor, @Id() id: string) {
    return getLesson(this.ctx, actor, id);
  }

  @Patch('lessons/:id')
  @Require('curriculum:manage')
  @HttpCode(204)
  @ApiZodBody(updateLessonSchema)
  updateLesson(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateLessonSchema) body: In<typeof updateLessonSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateLesson(this.ctx, actor, id, body, meta);
  }

  @Post('lessons/:id/versions')
  @Require('curriculum:author')
  createDraft(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return createDraft(this.ctx, actor, id, meta);
  }

  @Get('versions/:id')
  @Require('curriculum:read')
  version(@CurrentActor() actor: Actor, @Id() id: string) {
    return getVersion(this.ctx, actor, id);
  }

  @Put('versions/:id')
  @Require('curriculum:author')
  @ApiZodBody(saveVersionSchema)
  save(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(saveVersionSchema) body: In<typeof saveVersionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveDraft(this.ctx, actor, id, body, meta);
  }

  @Post('versions/:id/submit')
  @Require('curriculum:author')
  @HttpCode(200)
  submit(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return moveVersion(this.ctx, actor, id, 'submit', meta);
  }

  @Post('versions/:id/publish')
  @Require('curriculum:manage')
  @HttpCode(200)
  @ApiZodBody(publishVersionSchema)
  publish(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(publishVersionSchema) body: In<typeof publishVersionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return moveVersion(this.ctx, actor, id, 'publish', meta, body);
  }

  @Post('versions/:id/discard')
  @Require('curriculum:author')
  @HttpCode(204)
  discard(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return discardDraft(this.ctx, actor, id, meta);
  }

  @Post('versions/:id/reject')
  @Require('curriculum:manage')
  @HttpCode(200)
  @ApiZodBody(rejectVersionSchema)
  reject(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(rejectVersionSchema) body: In<typeof rejectVersionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return moveVersion(this.ctx, actor, id, 'reject', meta, body);
  }

  @Post('versions/:id/archive')
  @Require('curriculum:manage')
  @HttpCode(200)
  archive(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return moveVersion(this.ctx, actor, id, 'archive', meta);
  }

  @Post('courses/:id/resources')
  @Require('curriculum:author')
  @ApiZodBody(resourceInputSchema)
  upload(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(resourceInputSchema) body: In<typeof resourceInputSchema>,
  ) {
    return requestUpload(this.ctx, this.storage, actor, id, body);
  }

  @Post('resources/:id/complete')
  @Require('curriculum:author')
  @HttpCode(200)
  complete(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return completeUpload(this.ctx, this.storage, actor, id, meta);
  }

  @Get('resources/:id/download')
  @Require('curriculum:read')
  download(@CurrentActor() actor: Actor, @Id() id: string) {
    return downloadResource(this.ctx, this.storage, actor, id);
  }
}
