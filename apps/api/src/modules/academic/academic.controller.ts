import {
  type Actor,
  addSession,
  bookMakeup,
  changeEnrollment,
  createClass,
  createRoom,
  enroll,
  enrollmentHistory,
  getClass,
  getSession,
  listClasses,
  listAbsences,
  listClassStaff,
  listRooms,
  listSessions,
  makeupOptions,
  moveSession,
  recordAttendance,
  type RequestMeta,
  setClassTeachers,
  transferEnrollment,
  updateClass,
  updateRoom,
  updateSession,
} from '@futuretech/backend-core';
import {
  addSessionSchema,
  attendanceInputSchema,
  classInputSchema,
  classTeachersSchema,
  enrollInputSchema,
  makeupSchema,
  pageQuerySchema,
  reasonSchema,
  roomInputSchema,
  sessionQuerySchema,
  transferSchema,
  updateClassSchema,
  updateRoomSchema,
  updateSessionSchema,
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
import { Require, RequireAny } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = () => Param('id', ParseUUIDPipe);
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

@ApiTags('academic')
@Controller()
export class AcademicController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('rooms')
  @Require('classes:read')
  rooms(@CurrentActor() actor: Actor, @Query('branchId') branchId?: string) {
    return listRooms(this.ctx, actor, branchId);
  }

  @Post('rooms')
  @Require('classes:manage')
  @ApiZodBody(roomInputSchema)
  createRoom(
    @CurrentActor() actor: Actor,
    @Valid(roomInputSchema) body: In<typeof roomInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createRoom(this.ctx, actor, body, meta);
  }

  @Patch('rooms/:id')
  @Require('classes:manage')
  @ApiZodBody(updateRoomSchema)
  updateRoom(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateRoomSchema) body: In<typeof updateRoomSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateRoom(this.ctx, actor, id, body, meta);
  }

  @Get('class-staff')
  @Require('classes:manage')
  classStaff(@CurrentActor() actor: Actor, @Query('branchId', ParseUUIDPipe) branchId: string) {
    return listClassStaff(this.ctx, actor, branchId);
  }

  @Get('classes')
  @RequireAny('classes:read', 'schedule:own')
  classes(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(pageQuerySchema)) query: In<typeof pageQuerySchema>,
  ) {
    return listClasses(this.ctx, actor, query);
  }

  @Post('classes')
  @Require('classes:manage')
  @ApiZodBody(classInputSchema)
  createClass(
    @CurrentActor() actor: Actor,
    @Valid(classInputSchema) body: In<typeof classInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createClass(this.ctx, actor, body, meta);
  }

  @Get('classes/:id')
  @RequireAny('classes:read', 'schedule:own')
  klass(@CurrentActor() actor: Actor, @Id() id: string) {
    return getClass(this.ctx, actor, id);
  }

  @Patch('classes/:id')
  @Require('classes:manage')
  @ApiZodBody(updateClassSchema)
  updateClass(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateClassSchema) body: In<typeof updateClassSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateClass(this.ctx, actor, id, body, meta);
  }

  @Put('classes/:id/teachers')
  @Require('classes:manage')
  @ApiZodBody(classTeachersSchema)
  teachers(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(classTeachersSchema) body: In<typeof classTeachersSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return setClassTeachers(this.ctx, actor, id, body, meta);
  }

  @Post('classes/:id/sessions')
  @Require('classes:manage')
  @ApiZodBody(addSessionSchema)
  addSession(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(addSessionSchema) body: In<typeof addSessionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return addSession(this.ctx, actor, id, body, meta);
  }

  @Get('classes/:id/absences')
  @Require('classes:manage')
  absences(@CurrentActor() actor: Actor, @Id() id: string) {
    return listAbsences(this.ctx, actor, id);
  }

  @Get('sessions/:id/makeup-options')
  @Require('classes:manage')
  makeupOptions(@CurrentActor() actor: Actor, @Id() id: string) {
    return makeupOptions(this.ctx, actor, id);
  }

  @Get('sessions')
  @RequireAny('classes:read', 'schedule:own')
  sessions(
    @CurrentActor() actor: Actor,
    @Query(new ZodPipe(sessionQuerySchema)) query: In<typeof sessionQuerySchema>,
  ) {
    return listSessions(this.ctx, actor, query);
  }

  @Get('sessions/:id')
  @RequireAny('classes:read', 'schedule:own')
  session(@CurrentActor() actor: Actor, @Id() id: string) {
    return getSession(this.ctx, actor, id);
  }

  @Patch('sessions/:id')
  @Require('classes:manage')
  @ApiZodBody(updateSessionSchema)
  updateSession(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateSessionSchema) body: In<typeof updateSessionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateSession(this.ctx, actor, id, body, meta);
  }

  @Post('sessions/:id/confirm')
  @Require('classes:manage')
  @HttpCode(200)
  confirm(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return moveSession(this.ctx, actor, id, 'confirm', meta);
  }

  @Post('sessions/:id/start')
  @Require('attendance:record')
  @HttpCode(200)
  start(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return moveSession(this.ctx, actor, id, 'start', meta);
  }

  @Post('sessions/:id/complete')
  @Require('attendance:record')
  @HttpCode(200)
  complete(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return moveSession(this.ctx, actor, id, 'complete', meta);
  }

  @Post('sessions/:id/cancel')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(reasonSchema)
  cancel(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(reasonSchema) body: In<typeof reasonSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return moveSession(this.ctx, actor, id, 'cancel', meta, body.reason);
  }

  @Put('sessions/:id/attendance')
  @Require('attendance:record')
  @ApiZodBody(attendanceInputSchema)
  attendance(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(attendanceInputSchema) body: In<typeof attendanceInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return recordAttendance(this.ctx, actor, id, body.records, meta);
  }

  @Post('sessions/:id/makeup')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(makeupSchema)
  makeup(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(makeupSchema) body: In<typeof makeupSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return bookMakeup(this.ctx, actor, id, body, meta);
  }

  @Post('classes/:id/enrollments')
  @Require('classes:manage')
  @ApiZodBody(enrollInputSchema)
  enroll(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(enrollInputSchema) body: In<typeof enrollInputSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return enroll(this.ctx, actor, id, body, meta);
  }

  @Post('enrollments/:id/hold')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(reasonSchema)
  hold(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(reasonSchema) body: In<typeof reasonSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return changeEnrollment(this.ctx, actor, id, 'hold', meta, body.reason);
  }

  @Post('enrollments/:id/resume')
  @Require('classes:manage')
  @HttpCode(200)
  resume(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return changeEnrollment(this.ctx, actor, id, 'resume', meta);
  }

  @Post('enrollments/:id/drop')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(reasonSchema)
  drop(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(reasonSchema) body: In<typeof reasonSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return changeEnrollment(this.ctx, actor, id, 'drop', meta, body.reason);
  }

  @Post('enrollments/:id/complete')
  @Require('classes:manage')
  @HttpCode(200)
  completeEnrollment(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return changeEnrollment(this.ctx, actor, id, 'complete', meta);
  }

  @Post('enrollments/:id/transfer')
  @Require('classes:manage')
  @HttpCode(200)
  @ApiZodBody(transferSchema)
  transfer(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(transferSchema) body: In<typeof transferSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return transferEnrollment(this.ctx, actor, id, body, meta);
  }

  @Get('enrollments/:id/history')
  @Require('classes:read')
  history(@CurrentActor() actor: Actor, @Id() id: string) {
    return enrollmentHistory(this.ctx, actor, id);
  }
}
