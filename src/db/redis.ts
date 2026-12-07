import { Redis } from 'ioredis';

export { Redis };

/**
 * Redis connection. BullMQ requires maxRetriesPerRequest = null on connections used by workers,
 * so we use it everywhere for consistency.
 */
export function createRedis(url: string, name: string): Redis {
  return new Redis(url, {
    connectionName: name,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false,
  });
}
