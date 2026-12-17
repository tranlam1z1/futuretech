import { z } from 'zod';

export const pageMetaSchema = z.object({
  category: z.string().trim().max(60).nullable().default(null),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  showPrices: z.boolean().default(false),
  publishAt: z.iso.datetime().nullable().default(null),
});
export type PageMetaInput = z.infer<typeof pageMetaSchema>;

export const pageExtrasSchema = z.object({
  category: z.string().nullable(),
  tags: z.array(z.string()),
  publishAt: z.string().nullable(),
  showPrices: z.boolean(),
  revisions: z.array(z.object({ id: z.uuid(), title: z.string(), createdAt: z.string() })),
});

export const courseFactsSchema = z.object({
  classes: z.array(
    z.object({ className: z.string(), branchName: z.string(), startDate: z.string() }),
  ),
  plans: z.array(z.object({ name: z.string(), unit: z.string(), amount: z.number() })),
  /** Courses to take before and after this one, nearest first. */
  pathway: z.object({ before: z.array(z.string()), after: z.array(z.string()) }),
});
