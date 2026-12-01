import pg from 'pg';

import type { AppConfig } from '../config/env.js';

const { Pool } = pg;

/**
 * Creates a bounded PostgreSQL connection pool using `pg.Pool`.
 * Enforces connection, idle, and statement timeouts to prevent resource exhaustion.
 *
 * @param config - Database pool configuration.
 * @returns Configured PostgreSQL connection pool.
 */
export function createDbPool(config: AppConfig): pg.Pool {
  return new Pool({
    connectionString: config.databaseUrl,
    max: config.dbPoolMax,
    idleTimeoutMillis: config.dbIdleTimeoutMs,
    connectionTimeoutMillis: config.dbConnectionTimeoutMs,
    statement_timeout: config.dbStatementTimeoutMs,
  });
}
