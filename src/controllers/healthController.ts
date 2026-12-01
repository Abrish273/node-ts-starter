import type { PostgresStore } from '../repositories/postgresStore.js';
import type { RouteResult } from '../types/http.js';
import { ResponseHandler, InternalCodes } from '../utils/response.js';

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
    try {
      await store.ping();
      const response = ResponseHandler.ok('Service healthy', 'SYS_HEALTH_1001', {
        status: 'ok',
        service: 'nodejs-api-starter',
        database: { status: 'up' },
      });
      return { statusCode: response.statusCode, payload: response };
    } catch {
      const response = ResponseHandler.error(
        503,
        'Service degraded',
        'SERVICE_UNAVAILABLE',
        InternalCodes.SYS_SERVICE_UNAVAILABLE,
        undefined,
        undefined,
      );
      return {
        statusCode: response.statusCode,
        payload: {
          ...response,
          data: {
            status: 'degraded',
            service: 'nodejs-api-starter',
            database: { status: 'down', error: 'Database unreachable' },
          },
        },
      };
    }
  }

  return { handleHealth };
}
