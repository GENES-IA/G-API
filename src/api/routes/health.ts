import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { checkHealth, type HealthDeps } from '../../services/health.js';

const check = z.object({ ok: z.boolean(), latencyMs: z.number(), error: z.string().optional() });

const healthResponse = z
  .object({
    status: z.enum(['ok', 'degraded']),
    uptimeSec: z.number(),
    checks: z.object({ database: check, redis: check }),
    sessions: z.object({ connected: z.number().nullable() }),
  })
  .meta({
    example: {
      status: 'ok',
      uptimeSec: 120,
      checks: { database: { ok: true, latencyMs: 3 }, redis: { ok: true, latencyMs: 1 } },
      sessions: { connected: 2 },
    },
  });

export const healthRoutes: FastifyPluginAsyncZod<{ health: HealthDeps }> = async (app, opts) => {
  app.get(
    '/health',
    {
      schema: {
        tags: ['system'],
        summary: 'Verifica banco, Redis e sessões conectadas',
        response: { 200: healthResponse, 503: healthResponse },
      },
    },
    async (_req, reply) => {
      const report = await checkHealth(opts.health);
      return reply.status(report.status === 'ok' ? 200 : 503).send(report);
    },
  );
};
