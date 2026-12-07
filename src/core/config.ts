import os from 'node:os';
import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const csv = z.string().transform((v) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(3000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    LOG_PRETTY: bool.default(false),
    PUBLIC_URL: z.url().default('http://localhost:3000'),

    DATABASE_URL: z.string().min(1).refine((v) => /^postgres(ql)?:\/\//.test(v), 'must be a postgres:// URL'),
    REDIS_URL: z.string().min(1).refine((v) => /^rediss?:\/\//.test(v), 'must be a redis:// URL'),

    /** Token for /v1/admin routes (create tenants and API keys). */
    ADMIN_TOKEN: z.string().min(24, 'ADMIN_TOKEN must have at least 24 characters'),

    /** Identifies this session-host process in locks and logs. */
    WORKER_ID: z.string().min(1).default(`${os.hostname()}-${process.pid}`),
    SESSION_LOCK_TTL_MS: z.coerce.number().int().min(5_000).default(30_000),
    RECONNECT_BASE_DELAY_MS: z.coerce.number().int().min(100).default(2_000),
    RECONNECT_MAX_DELAY_MS: z.coerce.number().int().min(1_000).default(120_000),
    RECONNECT_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(20),

    // Default send limits per instance (each instance can override).
    SEND_MIN_INTERVAL_SEC: z.coerce.number().min(0).default(10),
    SEND_MAX_PER_HOUR: z.coerce.number().int().min(1).default(60),
    SEND_MAX_PER_DAY: z.coerce.number().int().min(1).default(300),
    SEND_JITTER_MIN_MS: z.coerce.number().int().min(0).default(3_000),
    SEND_JITTER_MAX_MS: z.coerce.number().int().min(0).default(8_000),
    SEND_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(5),
    TYPING_MS_PER_CHAR: z.coerce.number().int().min(0).default(40),
    TYPING_MIN_MS: z.coerce.number().int().min(0).default(1_000),
    TYPING_MAX_MS: z.coerce.number().int().min(0).default(8_000),

    WEBHOOK_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(8),
    WEBHOOK_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(10_000),

    /** Incoming messages equal to one of these words (case-insensitive) add the sender to the opt-out list. */
    OPT_OUT_KEYWORDS: csv.default(['SAIR', 'PARAR', 'STOP', 'CANCELAR']),

    MEDIA_MAX_BYTES: z.coerce.number().int().min(1).default(16 * 1024 * 1024),
  })
  .refine((c) => c.SEND_JITTER_MAX_MS >= c.SEND_JITTER_MIN_MS, {
    message: 'SEND_JITTER_MAX_MS must be >= SEND_JITTER_MIN_MS',
    path: ['SEND_JITTER_MAX_MS'],
  })
  .refine((c) => c.TYPING_MAX_MS >= c.TYPING_MIN_MS, {
    message: 'TYPING_MAX_MS must be >= TYPING_MIN_MS',
    path: ['TYPING_MAX_MS'],
  });

export type Config = z.infer<typeof envSchema>;

export class ConfigError extends Error {}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(env)'}: ${i.message}`);
    throw new ConfigError(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

let cached: Config | undefined;

/** Validated config from process.env, loaded once. Throws with the list of invalid variables. */
export function getConfig(): Config {
  cached ??= loadConfig(process.env);
  return cached;
}
