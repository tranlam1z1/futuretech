import { z } from 'zod';

export const materialsSchema = z.object({
  items: z.array(
    z.object({
      sessionId: z.uuid(),
      className: z.string(),
      number: z.number(),
      startsAt: z.string(),
      title: z.string(),
      /** Parts list of a build guide. */
      parts: z.array(z.string()).optional(),
      entries: z.array(
        z.object({
          id: z.uuid(),
          kind: z.string(),
          title: z.string(),
          resourceId: z.uuid().nullable(),
          /** Set for an uploaded file: image files can be shown as numbered steps. */
          mimeType: z.string().nullable().optional(),
        }),
      ),
    }),
  ),
});
export const openedSchema = z.object({ url: z.string() });

export const achievementsSchema = z.object({
  points: z.number(),
  level: z.number(),
  attended: z.number(),
  streakWeeks: z.number(),
  missions: z.array(z.object({ name: z.string(), done: z.boolean() })),
  badges: z.array(z.object({ code: z.string(), name: z.string() })),
  completedCourses: z.array(z.string()).optional(),
  projects: z.array(
    z.object({ title: z.string(), link: z.string().nullable(), score: z.number().nullable() }),
  ),
  certificates: z.array(
    z.object({ code: z.string(), courseName: z.string(), issuedAt: z.string() }),
  ),
});
export type Achievements = z.infer<typeof achievementsSchema>;

export const childFeesSchema = z.object({
  items: z.array(
    z.object({
      contractNumber: z.number(),
      planName: z.string(),
      total: z.number(),
      receipts: z
        .array(
          z.object({
            number: z.number(),
            kind: z.string(),
            method: z.string(),
            amount: z.number(),
            receivedAt: z.string(),
          }),
        )
        .optional(),
      instalments: z.array(
        z.object({
          seq: z.number(),
          dueDate: z.string(),
          amount: z.number(),
          paid: z.number(),
        }),
      ),
    }),
  ),
});

export const childRecordSchema = z.object({
  attendance: z.array(
    z.object({
      className: z.string(),
      number: z.number(),
      startsAt: z.string(),
      status: z.string(),
    }),
  ),
  work: z.array(
    z.object({
      title: z.string(),
      className: z.string(),
      submittedAt: z.string(),
      link: z.string().nullable(),
      text: z.string().nullable(),
      late: z.boolean(),
    }),
  ),
});

export const surveySchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).nullable().default(null),
  wantsReenroll: z.boolean().default(false),
  recommend: z.number().int().min(0).max(10).nullable().default(null),
});
export type SurveyInput = z.infer<typeof surveySchema>;

export const surveyListSchema = z.object({
  average: z.number().nullable(),
  /** Percent of 9–10 minus percent of 0–6; null without any answer. */
  nps: z.number().nullable(),
  count: z.number(),
  items: z.array(
    z.object({
      id: z.uuid(),
      studentName: z.string(),
      rating: z.number(),
      recommend: z.number().nullable(),
      comment: z.string().nullable(),
      wantsReenroll: z.boolean(),
      createdAt: z.string(),
    }),
  ),
});
