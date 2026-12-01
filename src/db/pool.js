import pg from 'pg';

const { Pool } = pg;

/**
 * Creates a bounded PostgreSQL connection pool using `pg.Pool`.
 * Enforces connection, idle, and statement timeouts to prevent resource exhaustion.
 *
 * @param {{
 *   databaseUrl: string,
 *   dbPoolMax: number,
 *   dbIdleTimeoutMs: number,
 *   dbConnectionTimeoutMs: number,
 *   dbStatementTimeoutMs: number
 * }} config - Database pool configuration.
 * @returns {pg.Pool} Configured PostgreSQL connection pool.
 */
export function createDbPool(config) {
  return new Pool({
    connectionString: config.databaseUrl,
    max: config.dbPoolMax,
    idleTimeoutMillis: config.dbIdleTimeoutMs,
    connectionTimeoutMillis: config.dbConnectionTimeoutMs,
    statement_timeout: config.dbStatementTimeoutMs,
  });
}
