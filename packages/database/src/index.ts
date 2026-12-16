import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.js';

export { Prisma } from './generated/client.js';
export type { PrismaClient };

/** Server only. */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({
    // The adapter reads and writes timestamps as UTC, so the session must be UTC whatever the server is.
    adapter: new PrismaPg({
      connectionString,
      connectionTimeoutMillis: 5_000,
      options: '-c timezone=UTC',
    }),
  });
}
export * from './test-database.js';
export type * from './generated/enums.js';
