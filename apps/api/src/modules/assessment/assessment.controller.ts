import {
  type Actor,
  listAnnouncements,
  listNotifications,
  markRead,
  progressOf,
  publishReport,
  sendAnnouncement,
  sessionReports,
  ownStudentId,
  certificatesOf,
  classCertificates,
  closeAssignment,
  createAssignment,
  createQuestion,
  getAssignment,
  getChild,
  getOwnAssignment,
  gradebook,
  gradeSubmission,
  issueCertificate,
  listAssignments,
  listOwnAssignments,
  listChapterOptions,
  listQuestions,
  listSubmissions,
  ownCertificates,
  ownGrades,
  publishAssignment,
  publishedGrades,
  publishGrades,
  type RequestMeta,
  revokeCertificate,
  startAttempt,
  submitWork,
  updateAssignment,
  updateQuestion,
} from '@futuretech/backend-core';
import {
  announcementInputSchema,
  markReadSchema,
  reportInputSchema,
  assignmentInputSchema,
  certificateRuleSchema,
  gradeSchema,
  questionInputSchema,
  revokeCertificateSchema,
  submitWorkSchema,
  updateAssignmentSchema,
  updateQuestionSchema,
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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { Authenticated, Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

@ApiTags('assessment')
@Controller()
export class AssessmentController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  // --- Question bank -----------------------------------------------------------------

  @Get('courses/:id/chapter-options')
  @Require('curriculum:read')
  chapterOptions(@CurrentActor() actor: Actor, @Id() id: string) {
    return listChapterOptions(this.ctx, actor, id);
  }

  @Get('courses/:id/questions')
  @Require('curriculum:read')
  questions(@CurrentActor() actor: Actor, @Id() id: string) {
    return listQuestions(this.ctx, actor, id);
  }

  @Post('courses/:id/questions')
  @Require('curriculum:author')
  @ApiZodBody(questionInputSchema)
  addQuestion(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(questionInputSchema) body: In<typeof questionInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createQuestion(this.ctx, actor, id, { ...body, answer: body.answer ?? null }, meta);
  }

  @Put('questions/:id')
  @Require('curriculum:author')
  @ApiZodBody(updateQuestionSchema)
  editQuestion(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateQuestionSchema) body: In<typeof updateQuestionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateQuestion(this.ctx, actor, id, { ...body, answer: body.answer ?? null }, meta);
  }

  // --- Assignments and grading (staff) -----------------------------------------------

  @Get('classes/:id/assignments')
  @Require('assessment:work')
  assignments(@CurrentActor() actor: Actor, @Id() id: string) {
    return listAssignments(this.ctx, actor, id);
  }

  @Post('classes/:id/assignments')
  @Require('assessment:work')
  @ApiZodBody(assignmentInputSchema)
  addAssignment(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(assignmentInputSchema) body: In<typeof assignmentInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createAssignment(this.ctx, actor, id, body, meta);
  }

  @Get('classes/:id/gradebook')
  @Require('assessment:work')
  book(@CurrentActor() actor: Actor, @Id() id: string) {
    return gradebook(this.ctx, actor, id);
  }

  @Get('assignments/:id')
  @Require('assessment:work')
  assignment(@CurrentActor() actor: Actor, @Id() id: string) {
    return getAssignment(this.ctx, actor, id);
  }

  @Put('assignments/:id')
  @Require('assessment:work')
  @ApiZodBody(updateAssignmentSchema)
  editAssignment(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateAssignmentSchema) body: In<typeof updateAssignmentSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateAssignment(this.ctx, actor, id, body, meta);
  }

  @Post('assignments/:id/publish')
  @Require('assessment:work')
  @HttpCode(200)
  publish(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return publishAssignment(this.ctx, actor, id, meta);
  }

  @Post('assignments/:id/close')
  @Require('assessment:work')
  @HttpCode(200)
  close(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return closeAssignment(this.ctx, actor, id, meta);
  }

  @Get('assignments/:id/submissions')
  @Require('assessment:work')
  submissions(@CurrentActor() actor: Actor, @Id() id: string) {
    return listSubmissions(this.ctx, actor, id);
  }

  @Put('submissions/:id/grade')
  @Require('assessment:work')
  @ApiZodBody(gradeSchema)
  grade(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(gradeSchema) body: In<typeof gradeSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return gradeSubmission(this.ctx, actor, id, body, meta);
  }

  @Post('assignments/:id/grades/publish')
  @Require('assessment:work')
  @HttpCode(200)
  publishAll(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return publishGrades(this.ctx, actor, id, meta);
  }

  // --- Certificates (academic office) ------------------------------------------------

  @Get('classes/:id/certificates')
  @Require('classes:manage')
  certificates(@CurrentActor() actor: Actor, @Id() id: string) {
    return classCertificates(this.ctx, actor, id);
  }

  @Post('enrollments/:id/certificate')
  @Require('classes:manage')
  @ApiZodBody(certificateRuleSchema)
  issue(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(certificateRuleSchema) body: In<typeof certificateRuleSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return issueCertificate(this.ctx, actor, id, body, meta);
  }

  @Post('certificates/:id/revoke')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(revokeCertificateSchema)
  revoke(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(revokeCertificateSchema) body: In<typeof revokeCertificateSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return revokeCertificate(this.ctx, actor, id, body.reason, meta);
  }

  // --- Student portal ----------------------------------------------------------------

  @Get('me/student/assignments')
  @Require('self:read')
  ownAssignments(@CurrentActor() actor: Actor) {
    return listOwnAssignments(this.ctx, actor);
  }

  @Get('me/student/assignments/:id')
  @Require('self:read')
  ownAssignment(@CurrentActor() actor: Actor, @Id() id: string) {
    return getOwnAssignment(this.ctx, actor, id);
  }

  @Post('me/student/assignments/:id/start')
  @Require('self:read')
  @HttpCode(200)
  start(@CurrentActor() actor: Actor, @Id() id: string) {
    return startAttempt(this.ctx, actor, id);
  }

  @Post('me/student/assignments/:id/submit')
  @Require('self:read')
  @HttpCode(200)
  @ApiZodBody(submitWorkSchema)
  submit(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(submitWorkSchema) body: In<typeof submitWorkSchema>,
  ) {
    return submitWork(this.ctx, actor, id, body);
  }

  @Get('me/student/grades')
  @Require('self:read')
  grades(@CurrentActor() actor: Actor) {
    return ownGrades(this.ctx, actor);
  }

  @Get('me/student/certificates')
  @Require('self:read')
  ownCerts(@CurrentActor() actor: Actor) {
    return ownCertificates(this.ctx, actor);
  }

  // --- Parent portal -----------------------------------------------------------------

  @Get('me/children/:id/grades')
  @Require('children:read')
  async childGrades(@CurrentActor() actor: Actor, @Id() id: string) {
    await getChild(this.ctx, actor, id);
    return publishedGrades(this.ctx.prisma, id);
  }

  @Get('me/children/:id/certificates')
  @Require('children:read')
  async childCerts(@CurrentActor() actor: Actor, @Id() id: string) {
    await getChild(this.ctx, actor, id);
    return certificatesOf(this.ctx.prisma, id);
  }

  // --- F10: reports, announcements, inbox, progress --------------------------------

  @Post('sessions/:id/report')
  @Require('assessment:work')
  @HttpCode(200)
  @ApiZodBody(reportInputSchema)
  report(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(reportInputSchema) body: In<typeof reportInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return publishReport(this.ctx, actor, id, body, meta);
  }

  @Get('sessions/:id/reports')
  @Require('assessment:work')
  reports(@CurrentActor() actor: Actor, @Id() id: string) {
    return sessionReports(this.ctx, actor, id);
  }

  @Post('classes/:id/announcements')
  @Require('assessment:work')
  @ApiZodBody(announcementInputSchema)
  announce(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(announcementInputSchema) body: In<typeof announcementInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return sendAnnouncement(this.ctx, actor, id, body, meta);
  }

  @Get('classes/:id/announcements')
  @Require('assessment:work')
  announcements(@CurrentActor() actor: Actor, @Id() id: string) {
    return listAnnouncements(this.ctx, actor, id);
  }

  @Get('me/notifications')
  @Authenticated()
  inbox(@CurrentActor() actor: Actor) {
    return listNotifications(this.ctx, actor);
  }

  @Post('me/notifications/read')
  @Authenticated()
  @HttpCode(200)
  @ApiZodBody(markReadSchema)
  read(@CurrentActor() actor: Actor, @Valid(markReadSchema) body: In<typeof markReadSchema>) {
    return markRead(this.ctx, actor, body.ids);
  }

  @Get('me/student/progress')
  @Require('self:read')
  async ownProgress(@CurrentActor() actor: Actor) {
    return progressOf(this.ctx.prisma, await ownStudentId(this.ctx, actor));
  }

  @Get('me/children/:id/progress')
  @Require('children:read')
  async childProgress(@CurrentActor() actor: Actor, @Id() id: string) {
    await getChild(this.ctx, actor, id);
    return progressOf(this.ctx.prisma, id);
  }
}
