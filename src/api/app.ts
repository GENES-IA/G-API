import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyError } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Config } from '../core/config.js';
import type { Logger } from '../core/logger.js';
import type { HealthDeps } from '../services/health.js';
import { healthRoutes } from './routes/health.js';

export interface AppDeps {
  config: Pick<Config, 'PUBLIC_URL'>;
  logger: Logger;
  health: HealthDeps;
}

export async function buildApp(deps: AppDeps) {
  const app = Fastify({
    loggerInstance: deps.logger,
    genReqId: () => crypto.randomUUID(),
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((err: FastifyError, req, reply) => {
    if (hasZodFastifySchemaValidationErrors(err)) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.validation.map((v) => ({ path: v.instancePath, message: v.message })),
      });
    }
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, 'request failed');
    return reply.status(status).send({
      error: status >= 500 ? 'INTERNAL_ERROR' : (err.code ?? 'REQUEST_ERROR'),
      message: status >= 500 ? 'Internal server error' : err.message,
    });
  });

  await app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Orquestrador WhatsApp',
        description: 'API de orquestração de envio e recebimento de mensagens WhatsApp por instância.',
        version: '0.1.0',
      },
      servers: [{ url: deps.config.PUBLIC_URL }],
      components: {
        securitySchemes: {
          apiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
          adminToken: { type: 'apiKey', in: 'header', name: 'X-Admin-Token' },
        },
      },
    },
    transform: jsonSchemaTransform,
  });
  await app.register(fastifySwaggerUi, { routePrefix: '/docs' });

  await app.register(healthRoutes, { health: deps.health });

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
