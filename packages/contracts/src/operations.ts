import { z } from 'zod';

const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).nullable().default(null);
const day = z.iso.date();
const version = z.number().int().min(1);

export const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
export const ticketStatusSchema = z.enum(TICKET_STATUSES);
export type TicketStatus = z.infer<typeof ticketStatusSchema>;

export const createTicketSchema = z.object({
  branchId: z.uuid(),
  studentId: z.uuid().nullable().default(null),
  subject: text(150),
  body: text(4000),
  urgent: z.boolean().default(false),
});
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export const updateTicketSchema = z.object({
  /** `null` removes the deadline, omitted leaves it. */
  dueDate: z.iso.date().nullable().optional(),
  status: ticketStatusSchema,
  urgent: z.boolean(),
  assigneeId: z.uuid().nullable(),
  version,
});
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export const ticketNoteSchema = z.object({ body: text(4000) });
export const ticketQuerySchema = z.object({ status: ticketStatusSchema.optional() });
export const ticketViewSchema = z.object({
  id: z.uuid(),
  number: z.number(),
  branchId: z.uuid(),
  studentName: z.string().nullable(),
  subject: z.string(),
  body: z.string(),
  status: ticketStatusSchema,
  urgent: z.boolean(),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.uuid().nullable(),
  assigneeName: z.string().nullable(),
  version: z.number(),
  createdAt: z.string(),
  notes: z.array(
    z.object({ id: z.uuid(), authorName: z.string(), body: z.string(), createdAt: z.string() }),
  ),
});
export type TicketView = z.infer<typeof ticketViewSchema>;
export const ticketListSchema = z.object({ items: z.array(ticketViewSchema) });

export const campaignSchema = z
  .object({
    code: text(150),
    name: text(150),
    channel: text(50),
    cost: z.number().int().min(0).max(2_000_000_000),
    startDate: day,
    endDate: day,
  })
  .refine((v) => v.endDate >= v.startDate, {
    path: ['endDate'],
    error: 'Ngày kết thúc phải từ ngày bắt đầu',
  });
export type CampaignInput = z.infer<typeof campaignSchema>;
export const campaignViewSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  channel: z.string(),
  cost: z.number(),
  startDate: z.string(),
  endDate: z.string(),
  version: z.number(),
  leads: z.number(),
  enrolled: z.number(),
  /** `null` when the reader may not see money. */
  revenue: z.number().nullable(),
});
export type CampaignView = z.infer<typeof campaignViewSchema>;
export const campaignListSchema = z.object({ items: z.array(campaignViewSchema) });

export const equipmentSchema = z.object({
  branchId: z.uuid(),
  code: text(40),
  name: text(150),
  quantity: z.number().int().min(0).max(100_000),
  active: z.boolean().default(true),
});
export type EquipmentInput = z.infer<typeof equipmentSchema>;
export const updateEquipmentSchema = equipmentSchema.omit({ branchId: true }).extend({ version });
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export const loanSchema = z.object({
  borrower: text(150),
  quantity: z.number().int().min(1).max(100_000),
  dueDate: day.nullable().default(null),
  note: optional(500),
});
export type LoanInput = z.infer<typeof loanSchema>;
export const equipmentViewSchema = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  code: z.string(),
  name: z.string(),
  quantity: z.number(),
  available: z.number(),
  active: z.boolean(),
  version: z.number(),
  checks: z.array(
    z.object({
      id: z.uuid(),
      kind: z.enum(['COUNT', 'MAINTENANCE']),
      counted: z.number().nullable(),
      expected: z.number().nullable(),
      note: z.string().nullable(),
      createdAt: z.string(),
    }),
  ),
  loans: z.array(
    z.object({
      id: z.uuid(),
      borrower: z.string(),
      quantity: z.number(),
      outAt: z.string(),
      dueDate: z.string().nullable(),
      note: z.string().nullable(),
    }),
  ),
});
export type EquipmentView = z.infer<typeof equipmentViewSchema>;
export const equipmentListSchema = z.object({ items: z.array(equipmentViewSchema) });

export const equipmentCheckSchema = z
  .object({
    kind: z.enum(['COUNT', 'MAINTENANCE']),
    counted: z.number().int().min(0).max(100_000).nullable().default(null),
    note: optional(500),
  })
  .refine((v) => (v.kind === 'COUNT' ? v.counted !== null : !!v.note), {
    error: 'Kiểm kê cần số đếm được; bảo trì cần ghi chú',
  });
export type EquipmentCheckInput = z.infer<typeof equipmentCheckSchema>;

export const staffDocumentSchema = z.object({
  kind: z.enum(['CONTRACT', 'CERTIFICATE']),
  name: text(150),
  startsOn: day.nullable().default(null),
  endsOn: day.nullable().default(null),
});
export type StaffDocumentInput = z.infer<typeof staffDocumentSchema>;
export const staffDetailSchema = z.object({
  documents: z.array(staffDocumentSchema.extend({ id: z.uuid() })),
  sessions: z.array(
    z.object({
      id: z.uuid(),
      startsAt: z.string(),
      className: z.string(),
      roomName: z.string(),
    }),
  ),
});

export const ATTACHMENT_OWNERS = [
  'STUDENT',
  'CONTRACT',
  'PAYMENT',
  'STAFF',
  'SUBMISSION',
  'REPORT',
] as const;
export const attachmentOwnerSchema = z.enum(ATTACHMENT_OWNERS);
export type AttachmentOwner = z.infer<typeof attachmentOwnerSchema>;
export const recordFileListSchema = z.object({
  items: z.array(
    z.object({ id: z.uuid(), fileName: z.string(), size: z.number(), createdAt: z.string() }),
  ),
});

export const staffProfileSchema = z.object({
  title: text(100),
  department: optional(100),
  hiredOn: day.nullable().default(null),
  note: optional(1000),
});
export type StaffProfileInput = z.infer<typeof staffProfileSchema>;
export const staffListSchema = z.object({
  items: z.array(
    z.object({
      userId: z.uuid(),
      name: z.string(),
      roles: z.array(z.string()),
      profile: staffProfileSchema.nullable(),
    }),
  ),
});

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng dạng YYYY-MM');
export const timesheetQuerySchema = z.object({ month: monthSchema });
export const timesheetSchema = z.object({
  workDate: day,
  minutes: z.number().int().min(1).max(1440),
  note: optional(500),
});
export type TimesheetInput = z.infer<typeof timesheetSchema>;
export const timesheetListSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      userId: z.uuid(),
      userName: z.string(),
      workDate: z.string(),
      minutes: z.number(),
      note: z.string().nullable(),
      approved: z.boolean(),
    }),
  ),
});

export const forumPostSchema = z.object({
  body: text(2000),
  parentId: z.uuid().nullable().default(null),
});
export type ForumPostInput = z.infer<typeof forumPostSchema>;
export const hidePostSchema = z.object({ hidden: z.boolean() });
const post = z.object({
  id: z.uuid(),
  authorName: z.string(),
  body: z.string(),
  hidden: z.boolean(),
  createdAt: z.string(),
});
export const forumSchema = z.object({
  canModerate: z.boolean(),
  items: z.array(post.extend({ replies: z.array(post) })),
});
export const forumClassesSchema = z.object({
  items: z.array(z.object({ id: z.uuid(), name: z.string() })),
});

export const qualityReportSchema = z.object({
  days: z.number(),
  atRisk: z.array(
    z.object({ name: z.string(), absences: z.number(), classes: z.array(z.string()) }),
  ),
  teachers: z.array(
    z.object({
      name: z.string(),
      sessions: z.number(),
      completedRate: z.number().nullable(),
      attendanceRate: z.number().nullable(),
      /** Average 1–5 of the surveys of this teacher's pupils; `null` without any. */
      satisfaction: z.number().nullable(),
      surveys: z.number(),
    }),
  ),
  lowScores: z.array(z.object({ name: z.string(), average: z.number() })),
  inactive: z.array(z.object({ name: z.string(), missed: z.number() })),
});
