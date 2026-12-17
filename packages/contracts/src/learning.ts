import { z } from 'zod';

export const suggestionsSchema = z.object({
  items: z.array(
    z.object({ id: z.uuid(), name: z.string(), programName: z.string(), level: z.number() }),
  ),
});
export const reenrollSchema = z.object({ courseId: z.uuid() });

export const joinClassSchema = z.object({ code: z.string().trim().min(4).max(20) });
export const joinCodeSchema = z.object({ code: z.string(), expiresAt: z.string() });

export const rubricTemplateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  criteria: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        max: z.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(20),
});
export type RubricTemplateInput = z.infer<typeof rubricTemplateSchema>;
export const rubricTemplateListSchema = z.object({
  items: z.array(rubricTemplateSchema.extend({ id: z.uuid(), version: z.number() })),
});

export const competitionSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(4000),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  published: z.boolean().default(false),
  resultsPublic: z.boolean().default(false),
});
export type CompetitionInput = z.infer<typeof competitionSchema>;
export const entrySchema = z.object({
  link: z
    .string()
    .trim()
    .max(500)
    .regex(/^https:\/\/\S+$/, 'Liên kết phải bắt đầu bằng https://')
    .nullable()
    .default(null),
  note: z.string().trim().max(2000).nullable().default(null),
});
export type EntryInput = z.infer<typeof entrySchema>;
export const scoreSchema = z.object({ score: z.number().int().min(0).max(1000) });
export const advanceRoundSchema = z.object({
  entryIds: z.array(z.uuid()).min(1).max(500),
  endsAt: z.iso.datetime(),
});
export type AdvanceRoundInput = z.infer<typeof advanceRoundSchema>;
export const publicCompetitionsSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      description: z.string(),
      startsAt: z.string(),
      endsAt: z.string(),
      round: z.number(),
      results: z.array(
        z.object({
          rank: z.number(),
          name: z.string(),
          round: z.number(),
          score: z.number().nullable(),
        }),
      ),
    }),
  ),
});
export const competitionListSchema = z.object({
  items: z.array(
    competitionSchema.extend({
      id: z.uuid(),
      round: z.number(),
      mine: entrySchema.extend({ score: z.number().nullable(), round: z.number() }).nullable(),
      entries: z.array(
        z.object({
          id: z.uuid(),
          studentName: z.string(),
          link: z.string().nullable(),
          note: z.string().nullable(),
          score: z.number().nullable(),
          round: z.number(),
        }),
      ),
    }),
  ),
});

export const apiKeyInputSchema = z.object({ name: z.string().trim().min(1).max(100) });
export const createdSecretSchema = z.object({ secret: z.string() });
export const webhookInputSchema = z.object({
  url: z
    .string()
    .trim()
    .max(500)
    .regex(/^https:\/\/\S+$/, 'Chỉ nhận địa chỉ https://'),
});
export const developerSchema = z.object({
  keys: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      createdAt: z.string(),
      revokedAt: z.string().nullable(),
    }),
  ),
  webhooks: z.array(
    z.object({
      id: z.uuid(),
      url: z.string(),
      active: z.boolean(),
      lastError: z.string().nullable(),
    }),
  ),
});
