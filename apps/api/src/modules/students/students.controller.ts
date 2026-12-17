import {
  type Actor,
  addGuardian,
  changeLink,
  createStudent,
  getStudent,
  issueClassSignInCode,
  issueParentAccount,
  issueSignInCode,
  listStudents,
  type RequestMeta,
  revokeStudentAccess,
  setStudentConsent,
  studentConsents,
  updateGuardian,
  updateStudent,
} from '@futuretech/backend-core';
import {
  type AddGuardianInput,
  type IssueAccountInput,
  issueAccountSchema,
  addGuardianSchema,
  type PageQuery,
  pageQuerySchema,
  staffConsentInputSchema,
  type StudentInput,
  studentInputSchema,
  type UpdateGuardianInput,
  updateGuardianSchema,
  type UpdateStudentInput,
  updateStudentSchema,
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
import type { ApiEnv } from '@futuretech/backend-core';
import QRCode from 'qrcode';
import { Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { ENV } from '../../env.token.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = () => Param('id', ParseUUIDPipe);

@ApiTags('students')
@Controller()
export class StudentsController {
  constructor(
    @Inject(Dependencies) private readonly dependencies: Dependencies,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('students')
  @Require('students:read')
  list(@CurrentActor() actor: Actor, @Query(new ZodPipe(pageQuerySchema)) query: PageQuery) {
    return listStudents(this.ctx, actor, query);
  }

  @Get('students/:id')
  @Require('students:read')
  get(@CurrentActor() actor: Actor, @Id() id: string) {
    return getStudent(this.ctx, actor, id);
  }

  @Post('students')
  @Require('students:manage')
  @ApiZodBody(studentInputSchema)
  create(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(studentInputSchema)) body: StudentInput,
    @Meta() meta: RequestMeta,
  ) {
    return createStudent(this.ctx, actor, body, meta);
  }

  @Patch('students/:id')
  @Require('students:manage')
  @ApiZodBody(updateStudentSchema)
  update(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(updateStudentSchema)) body: UpdateStudentInput,
    @Meta() meta: RequestMeta,
  ) {
    return updateStudent(this.ctx, actor, id, body, meta);
  }

  @Get('students/:id/consents')
  @Require('students:read')
  consents(@CurrentActor() actor: Actor, @Id() id: string) {
    return studentConsents(this.ctx, actor, id);
  }

  /** Q07: from a signed paper form or a parent's request; the note says which. */
  @Put('students/:id/consents/public-media')
  @Require('students:manage')
  @ApiZodBody(staffConsentInputSchema)
  setConsent(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(staffConsentInputSchema)) body: { granted: boolean; note: string },
    @Meta() meta: RequestMeta,
  ) {
    return setStudentConsent(this.ctx, actor, id, body, meta);
  }

  @Post('students/:id/guardians')
  @Require('students:manage')
  @ApiZodBody(addGuardianSchema)
  addGuardian(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(addGuardianSchema)) body: AddGuardianInput,
    @Meta() meta: RequestMeta,
  ) {
    return addGuardian(this.ctx, actor, id, body, meta);
  }

  @Patch('guardians/:id')
  @Require('students:manage')
  @HttpCode(204)
  @ApiZodBody(updateGuardianSchema)
  updateGuardian(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(updateGuardianSchema)) body: UpdateGuardianInput,
    @Meta() meta: RequestMeta,
  ) {
    return updateGuardian(this.ctx, actor, id, body, meta);
  }

  @Post('guardian-links/:id/verify')
  @Require('students:manage')
  @HttpCode(200)
  verify(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return changeLink(this.ctx, actor, id, 'verify', meta);
  }

  @Post('guardian-links/:id/revoke')
  @Require('students:manage')
  @HttpCode(200)
  revoke(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return changeLink(this.ctx, actor, id, 'revoke', meta);
  }

  @Post('guardians/:id/account')
  @Require('students:manage')
  @HttpCode(200)
  @ApiZodBody(issueAccountSchema)
  account(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Body(new ZodPipe(issueAccountSchema)) body: IssueAccountInput,
    @Meta() meta: RequestMeta,
  ) {
    return issueParentAccount(this.ctx, actor, id, body, meta);
  }

  @Post('students/:id/sign-in-code')
  @Require('students:manage')
  @HttpCode(200)
  async issueCode(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return this.withQr(await issueSignInCode(this.ctx, actor, id, meta));
  }

  @Post('classes/:classId/students/:studentId/sign-in-code')
  @Require('assessment:work')
  @HttpCode(200)
  async issueClassCode(
    @CurrentActor() actor: Actor,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Meta() meta: RequestMeta,
  ) {
    return this.withQr(await issueClassSignInCode(this.ctx, actor, classId, studentId, meta));
  }

  private async withQr({ code, expiresAt }: { code: string; expiresAt: Date }) {
    // In the fragment, so the code never reaches a server log. No personal data in the QR.
    const link = `${new URL(this.env.APP_ORIGIN).origin}/student/enter#${code}`;
    return { code, expiresAt, qrDataUrl: await QRCode.toDataURL(link) };
  }

  @Post('students/:id/sign-in-code/revoke')
  @Require('students:manage')
  @HttpCode(204)
  revokeCode(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return revokeStudentAccess(this.ctx, actor, id, meta);
  }
}
