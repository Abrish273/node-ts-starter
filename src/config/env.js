/**
 * Parses a positive integer environment variable with a safe fallback.
 *
 * @param {string | undefined} rawValue - Raw string value from process.env.
 * @param {number} fallback - Default value when rawValue is undefined.
 * @param {string} name - Variable name for clear startup error reporting.
 * @returns {number} Validated positive integer.
 */
function parsePositiveInt(rawValue, fallback, name) {
  if (rawValue === undefined || rawValue === '') {
    return fallback;
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid configuration: ${name} must be a positive integer`);
  }
  return parsed;
}

/**
 * Loads and validates runtime configuration from environment variables.
 * Fails fast in production if JWT_SECRET is missing or too short.
 *
 * @param {NodeJS.ProcessEnv} [env=process.env] - Environment map to read from.
 * @returns {Readonly<{
 *   nodeEnv: string,
 *   port: number,
 *   host: string,
 *   jwtSecret: string,
 *   jwtExpiresInSeconds: number,
 *   requestTimeoutMs: number,
 *   bodyLimitBytes: number,
 *   logLevel: string
 * }>} Immutable application configuration object.
 */
export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const defaultDevSecret = 'dev-only-synthetic-jwt-secret-change-me-32chars';
  const jwtSecret = env.JWT_SECRET || (nodeEnv === 'production' ? '' : defaultDevSecret);

  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('Invalid configuration: JWT_SECRET must be at least 32 characters');
  }

  return Object.freeze({
    nodeEnv,
    port: parsePositiveInt(env.PORT, 3000, 'PORT'),
    host: env.HOST || '127.0.0.1',
    jwtSecret,
    jwtExpiresInSeconds: parsePositiveInt(env.JWT_EXPIRES_IN_SECONDS, 3600, 'JWT_EXPIRES_IN_SECONDS'),
    requestTimeoutMs: parsePositiveInt(env.REQUEST_TIMEOUT_MS, 5000, 'REQUEST_TIMEOUT_MS'),
    bodyLimitBytes: parsePositiveInt(env.BODY_LIMIT_BYTES, 65536, 'BODY_LIMIT_BYTES'),
    logLevel: env.LOG_LEVEL || 'info',
  });
}
