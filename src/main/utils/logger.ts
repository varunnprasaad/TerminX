/**
 * Minimal structured logger. We avoid console.log in services so that we can
 * later route output to a file or a remote sink without changing call sites.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';

const isDev = process.env.NODE_ENV !== 'production';

function emit(level: Level, msg: string, ctx?: Record<string, unknown>): void {
  const ts = new Date().toISOString();
  const line = ctx
    ? `[${ts}] ${level.toUpperCase()} ${msg} ${safeJson(ctx)}`
    : `[${ts}] ${level.toUpperCase()} ${msg}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else if (level === 'debug' && !isDev) return;
  else console.log(line);
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '[unserializable]';
  }
}

export const logger = {
  debug: (msg: string, ctx?: Record<string, unknown>) => emit('debug', msg, ctx),
  info: (msg: string, ctx?: Record<string, unknown>) => emit('info', msg, ctx),
  warn: (msg: string, ctx?: Record<string, unknown>) => emit('warn', msg, ctx),
  error: (msg: string, ctx?: Record<string, unknown>) => emit('error', msg, ctx)
};
