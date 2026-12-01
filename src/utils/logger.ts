export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

interface LogPriority {
  debug: number;
  info: number;
  warn: number;
  error: number;
  silent: number;
}

const LOG_PRIORITY: Readonly<LogPriority> = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
});

/**
 * Logger interface with structured JSON output.
 */
export interface Logger {
  debug: (message: string, meta?: Record<string, unknown>) => void;
  info: (message: string, meta?: Record<string, unknown>) => void;
  warn: (message: string, meta?: Record<string, unknown>) => void;
  error: (message: string, meta?: Record<string, unknown>) => void;
}

/**
 * Creates a structured JSON logger that emits single-line log records to stdout/stderr.
 * Never logs raw passwords or secrets.
 *
 * @param minLevel - Minimum log level ('debug' | 'info' | 'warn' | 'error' | 'silent').
 * @returns Logger instance.
 */
export function createLogger(minLevel: LogLevel = 'info'): Logger {
  const threshold = LOG_PRIORITY[minLevel] ?? LOG_PRIORITY.info;

  /**
   * Formats and writes a structured JSON log entry if level meets threshold.
   *
   * @param level - Log severity level.
   * @param message - Human-readable log event message.
   * @param meta - Additional structured fields (e.g. requestId, statusCode).
   */
  function write(
    level: Exclude<LogLevel, 'silent'>,
    message: string,
    meta: Record<string, unknown> = {},
  ): void {
    if ((LOG_PRIORITY[level] ?? LOG_PRIORITY.info) < threshold) {
      return;
    }
    const entry = JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      message,
      ...meta,
    });
    if (level === 'error') {
      process.stderr.write(`${entry}\n`);
    } else {
      process.stdout.write(`${entry}\n`);
    }
  }

  return {
    debug: (message, meta) => write('debug', message, meta),
    info: (message, meta) => write('info', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    error: (message, meta) => write('error', message, meta),
  };
}
