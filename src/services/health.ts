export interface HealthDeps {
  pingDatabase(): Promise<void>;
  pingRedis(): Promise<void>;
  countConnectedSessions(): Promise<number>;
}

export interface CheckResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface HealthReport {
  status: 'ok' | 'degraded';
  uptimeSec: number;
  checks: { database: CheckResult; redis: CheckResult };
  sessions: { connected: number | null };
}

async function timed(fn: () => Promise<void>, timeoutMs: number): Promise<CheckResult> {
  const start = performance.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timeout after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
    return { ok: true, latencyMs: Math.round(performance.now() - start) };
  } catch (err) {
    return { ok: false, latencyMs: Math.round(performance.now() - start), error: (err as Error).message };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth(deps: HealthDeps, timeoutMs = 2_000): Promise<HealthReport> {
  const [database, redis] = await Promise.all([timed(deps.pingDatabase, timeoutMs), timed(deps.pingRedis, timeoutMs)]);
  let connected: number | null = null;
  if (database.ok) {
    connected = await deps.countConnectedSessions().catch(() => null);
  }
  return {
    status: database.ok && redis.ok ? 'ok' : 'degraded',
    uptimeSec: Math.round(process.uptime()),
    checks: { database, redis },
    sessions: { connected },
  };
}
