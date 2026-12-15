import { Redis } from 'ioredis';

/** BullMQ workers require `maxRetriesPerRequest: null`. */
export const createRedis = (url: string): Redis => new Redis(url, { maxRetriesPerRequest: null });
