import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/core/config.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  ADMIN_TOKEN: 'x'.repeat(32),
};

describe('loadConfig', () => {
  it('applies defaults and coerces numbers', () => {
    const c = loadConfig({ ...base, PORT: '8080', SEND_MAX_PER_HOUR: '30' });
    expect(c.PORT).toBe(8080);
    expect(c.SEND_MAX_PER_HOUR).toBe(30);
    expect(c.SEND_MIN_INTERVAL_SEC).toBe(10);
    expect(c.OPT_OUT_KEYWORDS).toContain('SAIR');
    expect(c.LOG_PRETTY).toBe(false);
  });

  it('parses csv and booleans', () => {
    const c = loadConfig({ ...base, OPT_OUT_KEYWORDS: ' sair , stop,,', LOG_PRETTY: 'true' });
    expect(c.OPT_OUT_KEYWORDS).toEqual(['sair', 'stop']);
    expect(c.LOG_PRETTY).toBe(true);
  });

  it('lists every invalid variable', () => {
    expect(() => loadConfig({ DATABASE_URL: 'mysql://x', ADMIN_TOKEN: 'short' })).toThrowError(ConfigError);
    try {
      loadConfig({ DATABASE_URL: 'mysql://x', ADMIN_TOKEN: 'short' });
    } catch (e) {
      const msg = (e as Error).message;
      expect(msg).toContain('DATABASE_URL');
      expect(msg).toContain('REDIS_URL');
      expect(msg).toContain('ADMIN_TOKEN');
    }
  });

  it('rejects jitter max below min', () => {
    expect(() => loadConfig({ ...base, SEND_JITTER_MIN_MS: '5000', SEND_JITTER_MAX_MS: '1000' })).toThrow(
      /SEND_JITTER_MAX_MS/,
    );
  });
});
