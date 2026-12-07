import { pino } from 'pino';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/api/app.js';
import type { HealthDeps } from '../src/services/health.js';

const logger = pino({ level: 'silent' });

async function appWith(health: HealthDeps) {
  return buildApp({ config: { PUBLIC_URL: 'http://localhost:3000' }, logger, health });
}

describe('GET /health', () => {
  it('returns 200 when database and redis respond', async () => {
    const app = await appWith({
      pingDatabase: async () => {},
      pingRedis: async () => {},
      countConnectedSessions: async () => 3,
    });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.sessions.connected).toBe(3);
    await app.close();
  });

  it('returns 503 and the error when redis is down', async () => {
    const app = await appWith({
      pingDatabase: async () => {},
      pingRedis: async () => {
        throw new Error('ECONNREFUSED');
      },
      countConnectedSessions: async () => 0,
    });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json().checks.redis).toMatchObject({ ok: false, error: 'ECONNREFUSED' });
    await app.close();
  });

  it('does not count sessions when the database is down', async () => {
    let counted = false;
    const app = await appWith({
      pingDatabase: async () => {
        throw new Error('db down');
      },
      pingRedis: async () => {},
      countConnectedSessions: async () => {
        counted = true;
        return 1;
      },
    });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json().sessions.connected).toBeNull();
    expect(counted).toBe(false);
    await app.close();
  });

  it('serves the OpenAPI document', async () => {
    const app = await appWith({
      pingDatabase: async () => {},
      pingRedis: async () => {},
      countConnectedSessions: async () => 0,
    });
    const res = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
    expect(res.json().paths['/health']).toBeDefined();
    await app.close();
  });
});
