import {
  type Actor,
  addForumPost,
  addStaffDocument,
  checkEquipment,
  completeRecordFile,
  createRecordFile,
  listRecordFiles,
  recordFileLink,
  staffDetail,
  addTicketNote,
  approveTimesheet,
  createEquipment,
  createTicket,
  hideForumPost,
  lendEquipment,
  listCampaigns,
  listEquipment,
  listForum,
  listStaff,
  listTickets,
  listTimesheets,
  myForumClasses,
  qualityReport,
  type RequestMeta,
  returnLoan,
  saveCampaign,
  saveStaffProfile,
  saveTimesheet,
  updateEquipment,
  updateTicket,
} from '@futuretech/backend-core';
import {
  attachmentOwnerSchema,
  campaignSchema,
  createAttachmentSchema,
  equipmentCheckSchema,
  staffDocumentSchema,
  createTicketSchema,
  equipmentSchema,
  forumPostSchema,
  hidePostSchema,
  loanSchema,
  staffProfileSchema,
  ticketNoteSchema,
  ticketQuerySchema,
  timesheetQuerySchema,
  timesheetSchema,
  updateEquipmentSchema,
  updateTicketSchema,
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
import { Authenticated, Require } from '../../common/access.decorators.js';
import { CurrentActor, Meta } from '../../common/request-context.js';
import { ApiZodBody, ZodPipe } from '../../common/zod.js';
import { Dependencies } from '../../infra/dependencies.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);
const Owner = () => Param('owner', new ZodPipe(attachmentOwnerSchema));
const Valid = (schema: z.ZodType) => Body(new ZodPipe(schema));
const Q = (schema: z.ZodType) => Query(new ZodPipe(schema));
type In<T extends z.ZodType> = z.infer<T>;

/** Support, campaigns, equipment, workforce and class forums. */
@ApiTags('operations')
@Controller()
export class OperationsController {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  private get ctx() {
    return this.dependencies.identity;
  }

  @Get('tickets')
  @Require('support:work')
  tickets(@CurrentActor() actor: Actor, @Q(ticketQuerySchema) query: In<typeof ticketQuerySchema>) {
    return listTickets(this.ctx, actor, query.status);
  }

  @Post('tickets')
  @Require('support:work')
  @ApiZodBody(createTicketSchema)
  addTicket(
    @CurrentActor() actor: Actor,
    @Valid(createTicketSchema) body: In<typeof createTicketSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createTicket(this.ctx, actor, body, meta);
  }

  @Patch('tickets/:id')
  @Require('support:work')
  @ApiZodBody(updateTicketSchema)
  editTicket(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateTicketSchema) body: In<typeof updateTicketSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateTicket(this.ctx, actor, id, body, meta);
  }

  @Post('tickets/:id/notes')
  @Require('support:work')
  @ApiZodBody(ticketNoteSchema)
  note(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(ticketNoteSchema) body: In<typeof ticketNoteSchema>,
  ) {
    return addTicketNote(this.ctx, actor, id, body.body);
  }

  @Get('quality-report')
  @Require('reports:read')
  quality(@CurrentActor() actor: Actor) {
    return qualityReport(this.ctx, actor);
  }

  @Get('campaigns')
  @Require('campaigns:manage')
  campaigns(@CurrentActor() actor: Actor) {
    return listCampaigns(this.ctx, actor);
  }

  @Post('campaigns')
  @Require('campaigns:manage')
  @ApiZodBody(campaignSchema)
  addCampaign(
    @CurrentActor() actor: Actor,
    @Valid(campaignSchema) body: In<typeof campaignSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveCampaign(this.ctx, actor, body, meta);
  }

  @Put('campaigns/:id')
  @Require('campaigns:manage')
  @ApiZodBody(campaignSchema)
  editCampaign(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(campaignSchema) body: In<typeof campaignSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveCampaign(this.ctx, actor, body, meta, id);
  }

  @Get('equipment')
  @Require('inventory:manage')
  equipment(@CurrentActor() actor: Actor) {
    return listEquipment(this.ctx, actor);
  }

  @Post('equipment')
  @Require('inventory:manage')
  @ApiZodBody(equipmentSchema)
  addEquipment(
    @CurrentActor() actor: Actor,
    @Valid(equipmentSchema) body: In<typeof equipmentSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return createEquipment(this.ctx, actor, body, meta);
  }

  @Put('equipment/:id')
  @Require('inventory:manage')
  @ApiZodBody(updateEquipmentSchema)
  editEquipment(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(updateEquipmentSchema) body: In<typeof updateEquipmentSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return updateEquipment(this.ctx, actor, id, body, meta);
  }

  @Post('equipment/:id/loans')
  @Require('inventory:manage')
  @ApiZodBody(loanSchema)
  lend(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(loanSchema) body: In<typeof loanSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return lendEquipment(this.ctx, actor, id, body, meta);
  }

  @Post('equipment-loans/:id/return')
  @Require('inventory:manage')
  @HttpCode(200)
  giveBack(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return returnLoan(this.ctx, actor, id, meta);
  }

  @Post('equipment/:id/checks')
  @Require('inventory:manage')
  @ApiZodBody(equipmentCheckSchema)
  check(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(equipmentCheckSchema) body: In<typeof equipmentCheckSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return checkEquipment(this.ctx, actor, id, body, meta);
  }

  @Get('staff-profiles/:userId/detail')
  @Require('hr:manage')
  staffOne(@CurrentActor() actor: Actor, @Id('userId') userId: string) {
    return staffDetail(this.ctx, actor, userId);
  }

  @Post('staff-profiles/:userId/documents')
  @Require('hr:manage')
  @ApiZodBody(staffDocumentSchema)
  addDocument(
    @CurrentActor() actor: Actor,
    @Id('userId') userId: string,
    @Valid(staffDocumentSchema) body: In<typeof staffDocumentSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return addStaffDocument(this.ctx, actor, userId, body, meta);
  }

  // Who may see a record's files depends on the record, so it is checked in the use case.
  @Get('record-files/:owner/:ownerId')
  @Authenticated()
  files(
    @CurrentActor() actor: Actor,
    @Owner() owner: In<typeof attachmentOwnerSchema>,
    @Id('ownerId') ownerId: string,
  ) {
    return listRecordFiles(this.ctx, actor, owner, ownerId);
  }

  @Post('record-files/:owner/:ownerId')
  @Authenticated()
  @ApiZodBody(createAttachmentSchema)
  addFile(
    @CurrentActor() actor: Actor,
    @Owner() owner: In<typeof attachmentOwnerSchema>,
    @Id('ownerId') ownerId: string,
    @Valid(createAttachmentSchema) body: In<typeof createAttachmentSchema>,
  ) {
    return createRecordFile(this.ctx, this.dependencies.storage, actor, owner, ownerId, body);
  }

  @Post('record-file/:id/complete')
  @Authenticated()
  @HttpCode(204)
  completeFile(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return completeRecordFile(this.ctx, this.dependencies.storage, actor, id, meta);
  }

  @Get('record-file/:id')
  @Authenticated()
  fileLink(@CurrentActor() actor: Actor, @Id() id: string) {
    return recordFileLink(this.ctx, this.dependencies.storage, actor, id);
  }

  @Get('staff-profiles')
  @Require('hr:manage')
  staff(@CurrentActor() actor: Actor) {
    return listStaff(this.ctx, actor);
  }

  @Put('staff-profiles/:userId')
  @Require('hr:manage')
  @ApiZodBody(staffProfileSchema)
  saveProfile(
    @CurrentActor() actor: Actor,
    @Id('userId') userId: string,
    @Valid(staffProfileSchema) body: In<typeof staffProfileSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return saveStaffProfile(this.ctx, actor, userId, body, meta);
  }

  // Any staff member records their own days; the use case refuses families.
  @Get('timesheets')
  @Authenticated()
  timesheets(
    @CurrentActor() actor: Actor,
    @Q(timesheetQuerySchema) query: In<typeof timesheetQuerySchema>,
  ) {
    return listTimesheets(this.ctx, actor, query.month);
  }

  @Post('timesheets')
  @Authenticated()
  @HttpCode(204)
  @ApiZodBody(timesheetSchema)
  logDay(@CurrentActor() actor: Actor, @Valid(timesheetSchema) body: In<typeof timesheetSchema>) {
    return saveTimesheet(this.ctx, actor, body);
  }

  @Post('timesheets/:id/approve')
  @Require('hr:manage')
  @HttpCode(204)
  approve(@CurrentActor() actor: Actor, @Id() id: string, @Meta() meta: RequestMeta) {
    return approveTimesheet(this.ctx, actor, id, meta);
  }

  // Forum access depends on the class, so it is checked in the use case.
  @Get('forum/classes')
  @Authenticated()
  forumClasses(@CurrentActor() actor: Actor) {
    return myForumClasses(this.ctx, actor);
  }

  @Get('forum/classes/:id')
  @Authenticated()
  forum(@CurrentActor() actor: Actor, @Id() id: string) {
    return listForum(this.ctx, actor, id);
  }

  @Post('forum/classes/:id')
  @Authenticated()
  @ApiZodBody(forumPostSchema)
  post(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(forumPostSchema) body: In<typeof forumPostSchema>,
  ) {
    return addForumPost(this.ctx, actor, id, body);
  }

  @Patch('forum/posts/:id')
  @Authenticated()
  @ApiZodBody(hidePostSchema)
  hide(
    @CurrentActor() actor: Actor,
    @Id() id: string,
    @Valid(hidePostSchema) body: In<typeof hidePostSchema>,
  ) {
    return hideForumPost(this.ctx, actor, id, body.hidden);
  }
}
