import { createPrismaClient, type PrismaClient } from '@futuretech/database';

const DAY_MS = 24 * 60 * 60_000;

/**
 * B18 (D-065): job applications are kept for a year from arrival, handled or not, then deleted.
 * They hold an adult's contact details and nothing else refers to them.
 */
export async function purgeOldApplications(
  prisma: PrismaClient,
  days: number,
  now = new Date(),
): Promise<number> {
  if (days <= 0) return 0;
  const { count } = await prisma.jobApplication.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - days * DAY_MS) } },
  });
  return count;
}

export function createRetentionJob(databaseUrl: string, options: { applicationDays: number }) {
  const prisma = createPrismaClient(databaseUrl);
  return {
    run: async () => ({
      applications: await purgeOldApplications(prisma, options.applicationDays),
    }),
    close: () => prisma.$disconnect(),
  };
}
