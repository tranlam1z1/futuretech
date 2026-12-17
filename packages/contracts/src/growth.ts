import { z } from 'zod';

const stage = z.enum([
  'NEW',
  'CONTACTED',
  'TRIAL_BOOKED',
  'TRIALED',
  'REGISTERED',
  'ENROLLED',
  'LOST',
]);
/** An empty label brings the built-in wording back. */
export const stageLabelInputSchema = z.object({
  stage,
  label: z.string().trim().max(40),
  hidden: z.boolean().default(false),
});
export type StageLabelInput = z.infer<typeof stageLabelInputSchema>;
export const stageLabelListSchema = z.object({
  items: z.array(z.object({ stage, label: z.string(), hidden: z.boolean() })),
});

export const trialSlotInputSchema = z.object({
  branchId: z.uuid(),
  startsAt: z.iso.datetime(),
  title: z.string().trim().min(1).max(150),
  capacity: z.number().int().min(1).max(100),
  teacherId: z.uuid().optional(),
});
export type TrialSlotInput = z.infer<typeof trialSlotInputSchema>;
export const trialSlotActiveSchema = z.object({ active: z.boolean() });
export const publicTrialSlotsSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      branchCode: z.string(),
      startsAt: z.string(),
      title: z.string(),
      teacherName: z.string().nullable(),
    }),
  ),
});
export const trialSlotListSchema = z.object({
  teachers: z.array(z.object({ id: z.uuid(), name: z.string(), branchId: z.uuid() })),
  items: z.array(
    z.object({
      id: z.uuid(),
      branchName: z.string(),
      startsAt: z.string(),
      title: z.string(),
      teacherName: z.string().nullable(),
      capacity: z.number(),
      active: z.boolean(),
      leads: z.array(z.object({ id: z.uuid(), parentName: z.string() })),
    }),
  ),
});

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng dạng YYYY-MM');

export const leadExtrasSchema = z.object({
  score: z.number(),
  level: z.enum(['HOT', 'WARM', 'COLD']),
  reasons: z.array(z.string()),
  referral: z
    .object({
      studentName: z.string(),
      rewardNote: z.string().nullable(),
      rewardedAt: z.string().nullable(),
    })
    .nullable(),
  attachments: z.array(
    z.object({ id: z.uuid(), fileName: z.string(), size: z.number(), createdAt: z.string() }),
  ),
  /** Payments and complaints of the enrolled child, for the one timeline of the family. */
  history: z.array(z.object({ at: z.string(), text: z.string() })),
});
export type LeadExtras = z.infer<typeof leadExtrasSchema>;

export const referralSchema = z.object({
  /** The number printed on the referring child's profile. */
  studentNumber: z.number().int().min(1),
  rewardNote: z.string().trim().max(300).nullable().default(null),
  rewarded: z.boolean().default(false),
});
export type ReferralInput = z.infer<typeof referralSchema>;

export const createAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().max(100),
  size: z.number().int().min(1),
});
export type CreateAttachmentInput = z.infer<typeof createAttachmentSchema>;
export const attachmentUploadSchema = z.object({ id: z.uuid(), uploadUrl: z.string() });
export const fileLinkSchema = z.object({ url: z.string() });

export const segmentsSchema = z.object({
  items: z.array(z.object({ dimension: z.string(), value: z.string(), leads: z.number() })),
});

export const KPI_METRICS = ['NEW_LEADS', 'ENROLLMENTS', 'REVENUE'] as const;
export const kpiQuerySchema = z.object({ month });
export const kpiTargetSchema = z.object({
  branchId: z.uuid(),
  month,
  metric: z.enum(KPI_METRICS),
  target: z.number().int().min(0).max(2_000_000_000),
});
export type KpiTargetInput = z.infer<typeof kpiTargetSchema>;
export const kpiReportSchema = z.object({
  items: z.array(
    z.object({
      branchId: z.uuid(),
      branchName: z.string(),
      metric: z.enum(KPI_METRICS),
      target: z.number().nullable(),
      actual: z.number(),
    }),
  ),
});

export const workflowRuleSchema = z.object({
  stage: z.enum(['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIALED', 'REGISTERED']),
  afterDays: z.number().int().min(1).max(90),
  taskTitle: z.string().trim().min(1).max(200),
  active: z.boolean().default(true),
});
export type WorkflowRuleInput = z.infer<typeof workflowRuleSchema>;
export const workflowListSchema = z.object({
  items: z.array(workflowRuleSchema.extend({ id: z.uuid() })),
});

export const reconcileSchema = z.object({
  lines: z
    .array(
      z.object({
        reference: z.string().trim().max(100),
        amount: z.number().int(),
      }),
    )
    .min(1)
    .max(2000),
});
export type ReconcileInput = z.infer<typeof reconcileSchema>;
export const reconcileResultSchema = z.object({
  lines: z.array(
    z.object({
      reference: z.string(),
      amount: z.number(),
      result: z.enum(['MATCHED', 'AMOUNT_DIFFERS', 'NOT_FOUND', 'DUPLICATE']),
      receipt: z.number().nullable(),
    }),
  ),
  /** Transfers in the books that the statement does not show. */
  unmatched: z.array(
    z.object({ receipt: z.number(), reference: z.string().nullable(), amount: z.number() }),
  ),
});
export type ReconcileResult = z.infer<typeof reconcileResultSchema>;

export const discountHintsSchema = z.object({
  items: z.array(z.object({ discountId: z.uuid(), name: z.string(), reason: z.string() })),
});

export const transferListSchema = z.object({
  items: z.array(z.object({ from: z.string(), to: z.string(), at: z.string(), by: z.string() })),
});
