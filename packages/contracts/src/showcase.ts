import { z } from 'zod';

export const BLOCK_KINDS = [
  'BANNER',
  'ANNOUNCEMENT',
  'GALLERY',
  'TESTIMONIAL',
  'STUDENT_WORK',
  'EVENT',
  'JOB',
  'PARTNER',
  'PRODUCT',
  'TEACHER',
  'FAQ',
  'POPUP',
] as const;
export const blockKindSchema = z.enum(BLOCK_KINDS);
export type BlockKind = z.infer<typeof blockKindSchema>;

/** A path of this site or an https address: never `javascript:` or a protocol-relative URL. */
const linkSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^(\/(?!\/)|https:\/\/)\S*$/, 'Liên kết phải bắt đầu bằng / hoặc https://');

export const blockInputSchema = z.object({
  kind: blockKindSchema,
  title: z.string().trim().min(1).max(150),
  body: z.string().trim().max(2000).default(''),
  link: linkSchema.nullable().default(null),
  mediaId: z.uuid().nullable().default(null),
  /** A page of this site, such as `/programs/python-1`. Null: every page. */
  path: z
    .string()
    .trim()
    .max(200)
    .regex(/^\/(?!\/)\S*$/, 'Trang phải bắt đầu bằng /')
    .nullable()
    .default(null),
  sort: z.number().int().min(0).max(9999).default(0),
  /** Popups only: show at once, after scrolling half the page, or when the pointer leaves it. */
  trigger: z.enum(['LOAD', 'SCROLL', 'EXIT']).default('LOAD'),
  published: z.boolean().default(false),
  startsAt: z.iso.datetime().nullable().default(null),
  endsAt: z.iso.datetime().nullable().default(null),
});
export type BlockInput = z.infer<typeof blockInputSchema>;

export const updateBlockSchema = blockInputSchema.extend({ version: z.number().int().min(1) });
export type UpdateBlockInput = z.infer<typeof updateBlockSchema>;

export const blockViewSchema = z.object({
  id: z.uuid(),
  kind: blockKindSchema,
  title: z.string(),
  body: z.string(),
  link: z.string().nullable(),
  path: z.string().nullable(),
  trigger: z.string().optional(),
  mediaId: z.uuid().nullable(),
  mediaType: z.string().nullable(),
  mediaAlt: z.string().nullable(),
  mediaFolder: z.string().nullable().optional(),
  sort: z.number(),
  published: z.boolean(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  version: z.number(),
});
export type BlockView = z.infer<typeof blockViewSchema>;
export const blockListSchema = z.object({ items: z.array(blockViewSchema) });
export const blockQuerySchema = z.object({ kind: blockKindSchema.optional() });

export const MEDIA_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'] as const;
export const createMediaSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(MEDIA_TYPES),
  size: z.number().int().min(1),
  /** Screen readers and search engines read this: required, not optional. */
  alt: z.string().trim().min(1).max(200),
  folder: z.string().trim().max(60).default(''),
  /** Q07: children who can be recognised in it; each needs their parents' public consent. */
  studentIds: z.array(z.uuid()).max(30).default([]),
});
export type CreateMediaInput = z.infer<typeof createMediaSchema>;
export const mediaUploadSchema = z.object({ id: z.uuid(), uploadUrl: z.string() });
export const mediaViewSchema = z.object({
  folder: z.string().optional(),
  id: z.uuid(),
  fileName: z.string(),
  mimeType: z.string(),
  size: z.number(),
  alt: z.string(),
  /** Q07: a parent withdrew consent; the file is no longer public. */
  withdrawn: z.boolean().optional(),
  createdAt: z.string(),
});
export const mediaListSchema = z.object({ items: z.array(mediaViewSchema) });

/** Q07: children an editor may tag in a public photo. */
export const consentedStudentListSchema = z.object({
  items: z.array(z.object({ id: z.uuid(), name: z.string(), branchName: z.string() })),
});

export const consentSchema = z.object({
  purpose: z.literal('PUBLIC_MEDIA'),
  granted: z.boolean(),
  history: z.array(
    z.object({
      granted: z.boolean(),
      source: z.enum(['PARENT_PORTAL', 'STAFF_RECORD']),
      note: z.string().nullable(),
      recordedBy: z.string(),
      at: z.string(),
    }),
  ),
});
export const parentConsentInputSchema = z.object({ granted: z.boolean() });
export const staffConsentInputSchema = z.object({
  granted: z.boolean(),
  note: z.string().trim().min(3).max(300),
});

export const subscribeSchema = z.object({
  email: z.email().max(200).toLowerCase(),
  consent: z.literal(true, { error: 'Cần đồng ý nhận bản tin' }),
  /** Honeypot: people never see it. */
  website: z.string().max(0).optional(),
});
export type SubscribeInput = z.infer<typeof subscribeSchema>;

/** Wording of the printed certificate, one for the whole organisation. */
export const certificateTemplateSchema = z.object({
  title: z.string().trim().max(150).default(''),
  message: z.string().trim().max(500).default(''),
  signerName: z.string().trim().max(100).default(''),
  signerTitle: z.string().trim().max(100).default(''),
});
export type CertificateTemplate = z.infer<typeof certificateTemplateSchema>;

export const certificateCheckSchema = z.object({
  code: z.string(),
  valid: z.boolean(),
  /** Initials and given name only: the page is public and the holder is a child. */
  studentName: z.string(),
  courseName: z.string(),
  issuedAt: z.string(),
  revokedAt: z.string().nullable(),
});
export type CertificateCheck = z.infer<typeof certificateCheckSchema>;
