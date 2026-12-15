import type { PrismaClient } from './index.js';

/** Synthetic data only. Upserts, so it can run any number of times. */
export async function seed(prisma: PrismaClient): Promise<void> {
  const value = { synthetic: true, note: 'Dữ liệu giả lập cho development' };
  await prisma.systemSetting.upsert({
    where: { key: 'seed.dataset' },
    create: { key: 'seed.dataset', value },
    update: { value },
  });
}
