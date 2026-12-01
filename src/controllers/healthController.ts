import type { PostgresStore } from '../repositories/postgresStore.js';
import type { RouteResult } from '../types/http.js';

/**
 * Health controller interface.
 */
export interface HealthController {
  handleHealth: () => Promise<RouteResult>;
}

/**
 * Creates HTTP handlers for service health and PostgreSQL readiness checks.
 *
 * @param store - Data store exposing `ping()`.
 * @returns Health controller.
 */
export function createHealthController(store: PostgresStore): HealthController {
  /**
   * Handles `GET /health` by verifying PostgreSQL connectivity via `store.ping()`.
   * Returns `200 OK` when PostgreSQL is reachable, or `503 Service Unavailable` when down.
   *
   * @returns Health status response.
   */
  async function handleHealth(): Promise<RouteResult> {
    const timestamp = new Date().toISOString();

    try {
      await store.ping();
      return {
        statusCode: 200,
        payload: {
          status: 'ok',
          service: 'nodejs-api-starter',
          database: { status: 'up' },
          timestamp,
        },
      };
    } catch {
      return {
        statusCode: 503,
        payload: {
          status: 'degraded',
          service: 'nodejs-api-starter',
          database: { status: 'down', error: 'Database unreachable' },
          timestamp,
        },
      };
    }
  }

  return { handleHealth };
}
