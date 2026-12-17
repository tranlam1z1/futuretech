import type { PrismaClient } from '@futuretech/database';

export interface IdentityContext {
  prisma: PrismaClient;
}

export interface RequestMeta {
  requestId?: string;
  ip?: string;
}

/** The client or a transaction of it. */
export type Db = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'
>;
