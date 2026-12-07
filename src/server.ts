import 'dotenv/config';
import { buildApp } from './api/app.js';
import { getConfig } from './core/config.js';
import { createLogger } from './core/logger.js';
import { createPrisma } from './db/prisma.js';
import { createRedis } from './db/redis.js';

const config = getConfig();
const logger = createLogger(config, 'api');
const prisma = createPrisma(config.DATABASE_URL);
const redis = createRedis(config.REDIS_URL, 'api');

const app = await buildApp({
  config,
  logger,
  health: {
    pingDatabase: async () => {
      await prisma.$queryRaw`SELECT 1`;
    },
    pingRedis: async () => {
      await redis.ping();
    },
    countConnectedSessions: () => prisma.instance.count({ where: { status: 'CONNECTED' } }),
  },
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down api');
  try {
    await app.close();
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
  } finally {
    process.exit(0);
  }
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

await app.listen({ host: config.HOST, port: config.PORT });
