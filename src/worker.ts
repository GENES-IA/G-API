import 'dotenv/config';
import { getConfig } from './core/config.js';
import { createLogger } from './core/logger.js';
import { createPrisma } from './db/prisma.js';
import { createRedis } from './db/redis.js';

/**
 * Session host: owns the Baileys sockets and consumes the per-instance queues.
 * Stage 1 only boots the connections; sessions and queues are added in the next stages.
 */
const config = getConfig();
const logger = createLogger(config, 'worker').child({ workerId: config.WORKER_ID });
const prisma = createPrisma(config.DATABASE_URL);
const redis = createRedis(config.REDIS_URL, `worker:${config.WORKER_ID}`);

await prisma.$queryRaw`SELECT 1`;
await redis.ping();
logger.info('worker started');

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down worker');
  try {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
  } finally {
    process.exit(0);
  }
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
