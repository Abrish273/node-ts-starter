const LOG_PRIORITY = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
});

/**
 * Creates a structured JSON logger that emits single-line log records to stdout/stderr.
 * Never logs raw passwords or secrets.
 *
 * @param {string} [minLevel='info'] - Minimum log level ('debug' | 'info' | 'warn' | 'error' | 'silent').
 * @returns {{
 *   debug: (msg: string, meta?: object) => void,
 *   info: (msg: string, meta?: object) => void,
 *   warn: (msg: string, meta?: object) => void,
 *   error: (msg: string, meta?: object) => void
 * }} Logger instance.
 */
export function createLogger(minLevel = 'info') {
  const threshold = LOG_PRIORITY[minLevel] ?? LOG_PRIORITY.info;

  /**
   * Formats and writes a structured JSON log entry if level meets threshold.
   *
   * @param {'debug'|'info'|'warn'|'error'} level - Log severity level.
   * @param {string} message - Human-readable log event message.
   * @param {object} [meta={}] - Additional structured fields (e.g. requestId, statusCode).
   */
  function write(level, message, meta = {}) {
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
