import type { LogLevel } from '../utils/logger.js';

/**
 * Application configuration interface.
 */
export interface AppConfig {
  readonly nodeEnv: string;
  readonly port: number;
  readonly host: string;
  readonly jwtSecret: string;
  readonly jwtExpiresInSeconds: number;
  readonly refreshTokenTtlSeconds: number;
  readonly requestTimeoutMs: number;
  readonly bodyLimitBytes: number;
  readonly logLevel: LogLevel;
  readonly corsOrigin: string;
  readonly rateLimitWindowMs: number;
  readonly rateLimitMaxAttempts: number;
  readonly databaseUrl: string;
  readonly dbPoolMax: number;
  readonly dbIdleTimeoutMs: number;
  readonly dbConnectionTimeoutMs: number;
  readonly dbStatementTimeoutMs: number;
}

/**
 * Parses a positive integer environment variable with a safe fallback.
 *
 * @param rawValue - Raw string value from process.env.
 * @param fallback - Default value when rawValue is undefined.
 * @param name - Variable name for clear startup error reporting.
 * @returns Validated positive integer.
 */
function parsePositiveInt(
  rawValue: string | undefined,
  fallback: number,
  name: string,
): number {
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
 * Fails fast in production if JWT_SECRET is missing or too short, or if DATABASE_URL is missing.
 *
 * @param env - Environment map to read from.
 * @returns Immutable application configuration object.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV || 'development';
  const defaultDevSecret = 'dev-only-synthetic-jwt-secret-change-me-32chars';
  const jwtSecret =
    env.JWT_SECRET || (nodeEnv === 'production' ? '' : defaultDevSecret);

  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('Invalid configuration: JWT_SECRET must be at least 32 characters');
  }

  const defaultDevDatabaseUrl =
    'postgres://postgres:postgres_dev_only@127.0.0.1:5432/api_starter';
  const databaseUrl =
    env.DATABASE_URL || (nodeEnv === 'production' ? '' : defaultDevDatabaseUrl);

  if (!databaseUrl) {
    throw new Error('Invalid configuration: DATABASE_URL is required');
  }

  return Object.freeze({
    nodeEnv,
    port: parsePositiveInt(env.PORT, 3000, 'PORT'),
    host: env.HOST || '127.0.0.1',
    jwtSecret,
    jwtExpiresInSeconds: parsePositiveInt(
      env.JWT_EXPIRES_IN_SECONDS,
      900,
      'JWT_EXPIRES_IN_SECONDS',
    ),
    refreshTokenTtlSeconds: parsePositiveInt(
      env.REFRESH_TOKEN_TTL_SECONDS,
      604800,
      'REFRESH_TOKEN_TTL_SECONDS',
    ),
    requestTimeoutMs: parsePositiveInt(env.REQUEST_TIMEOUT_MS, 5000, 'REQUEST_TIMEOUT_MS'),
    bodyLimitBytes: parsePositiveInt(env.BODY_LIMIT_BYTES, 65536, 'BODY_LIMIT_BYTES'),
    logLevel: (env.LOG_LEVEL as LogLevel) || 'info',
    corsOrigin: env.CORS_ORIGIN || '',
    rateLimitWindowMs: parsePositiveInt(
      env.RATE_LIMIT_WINDOW_MS,
      60000,
      'RATE_LIMIT_WINDOW_MS',
    ),
    rateLimitMaxAttempts: parsePositiveInt(
      env.RATE_LIMIT_MAX_ATTEMPTS,
      10,
      'RATE_LIMIT_MAX_ATTEMPTS',
    ),
    databaseUrl,
    dbPoolMax: parsePositiveInt(env.DB_POOL_MAX, 10, 'DB_POOL_MAX'),
    dbIdleTimeoutMs: parsePositiveInt(env.DB_IDLE_TIMEOUT_MS, 10000, 'DB_IDLE_TIMEOUT_MS'),
    dbConnectionTimeoutMs: parsePositiveInt(
      env.DB_CONNECTION_TIMEOUT_MS,
      3000,
      'DB_CONNECTION_TIMEOUT_MS',
    ),
    dbStatementTimeoutMs: parsePositiveInt(
      env.DB_STATEMENT_TIMEOUT_MS,
      3000,
      'DB_STATEMENT_TIMEOUT_MS',
    ),
  });
}
