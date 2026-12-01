import http from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createDbPool } from './db/pool.js';
import { createPostgresStore } from './repositories/postgresStore.js';
import { createLogger } from './utils/logger.js';

/**
 * Boots the HTTP server with a bounded PostgreSQL connection pool,
 * bounded request timeouts, and graceful shutdown hooks.
 *
 * @returns {import('node:http').Server} Running HTTP server instance.
 */
export function startServer() {
  const config = loadConfig(process.env);
  const logger = createLogger(config.logLevel);
  const pool = createDbPool(config);
  const store = createPostgresStore(pool);
  const requestHandler = createApp(config, logger, store);

  const server = http.createServer(requestHandler);
  server.requestTimeout = config.requestTimeoutMs;
  server.headersTimeout = Math.min(config.requestTimeoutMs + 1000, 10000);

  server.listen(config.port, config.host, () => {
    logger.info('Server listening', {
      host: config.host,
      port: config.port,
      nodeEnv: config.nodeEnv,
    });
  });

  /**
   * Gracefully drains active HTTP connections and closes the PostgreSQL pool.
   *
   * @param {string} signal - OS signal received (SIGINT or SIGTERM).
   */
  function shutdown(signal) {
    logger.info('Shutdown signal received', { signal });
    server.close(async () => {
      try {
        await pool.end();
        logger.info('Server and database pool closed cleanly');
        process.exit(0);
      } catch (err) {
        logger.error('Error closing database pool', {
          errorMessage: err instanceof Error ? err.message : String(err),
        });
        process.exit(1);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
