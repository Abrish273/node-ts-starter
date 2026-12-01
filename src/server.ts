import http from 'node:http';

import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createDbPool } from './db/pool.js';
import { createPostgresStore } from './repositories/postgresStore.js';
import { logger } from './logger/logger.js';

export function startServer(): http.Server {
  const config = loadConfig(process.env);
  const pool = createDbPool(config);
  const store = createPostgresStore(pool);
  const requestHandler = createApp(config, store);

  const server = http.createServer(requestHandler);
  server.requestTimeout = config.requestTimeoutMs;
  server.headersTimeout = Math.min(config.requestTimeoutMs + 1000, 10000);

  server.listen(config.port, config.host, async () => {
    // Test database connection on startup - fail fast
    try {
      await pool.query('SELECT 1');
      logger.info(
        {
          event: 'startup.success',
          host: config.host,
          port: config.port,
          nodeEnv: config.nodeEnv,
          database: 'connected',
          url: `http://${config.host}:${config.port}`,
        },
        'Server started successfully',
      );
    } catch (err) {
      logger.error(
        {
          event: 'startup.failed',
          err,
          databaseUrl: config.databaseUrl.replace(/:[^:@]+@/, ':****@'),
        },
        'Database connection failed - exiting',
      );
      process.exit(1); // Fail fast per Harbor guide
    }
  });

  function shutdown(signal: string): void {
    logger.info({ event: 'shutdown.initiated', signal }, 'Shutdown signal received');
    
    server.close(async () => {
      try {
        await pool.end();
        logger.info({ event: 'shutdown.success' }, 'Server and database pool closed cleanly');
        process.exit(0);
      } catch (err) {
        logger.error(
          { event: 'shutdown.failed', err },
          'Error closing database pool',
        );
        process.exit(1);
      }
    });

    // Force exit after 25 seconds (Harbor guide standard)
    setTimeout(() => {
      logger.error({ event: 'shutdown.timeout' }, 'Forced shutdown after timeout');
      process.exit(1);
    }, 25000);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Crash on uncaught exception - Harbor guide
  process.on('uncaughtException', (err) => {
    logger.fatal({ event: 'process.uncaughtException', err }, 'Uncaught exception - exiting');
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.fatal({ event: 'process.unhandledRejection', reason }, 'Unhandled rejection - exiting');
    process.exit(1);
  });

  return server;
}

// Start server if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
