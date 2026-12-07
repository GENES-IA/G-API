import 'dotenv/config';
import { createPrisma } from '../src/db/prisma.js';

/**
 * Development seed: creates the "dev" tenant used until API-key auth arrives (stage 8).
 * Its id is fixed so the API can use it as the default tenant meanwhile.
 */
export const DEV_TENANT_ID = '00000000-0000-0000-0000-000000000001';

const url = process.env['DATABASE_URL'];
if (!url) throw new Error('DATABASE_URL is not set');

const prisma = createPrisma(url);
await prisma.tenant.upsert({
  where: { id: DEV_TENANT_ID },
  update: {},
  create: { id: DEV_TENANT_ID, name: 'dev' },
});
console.log(`seed ok: tenant dev (${DEV_TENANT_ID})`);
await prisma.$disconnect();
