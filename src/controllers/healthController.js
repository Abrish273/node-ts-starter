/**
 * Creates HTTP handlers for service health and PostgreSQL readiness checks.
 *
 * @param {{ ping?: () => Promise<boolean> }} store - Data store exposing `ping()`.
 * @returns {{ handleHealth: () => Promise<{ statusCode: number, payload: object }> }} Health controller.
 */
export function createHealthController(store) {
  /**
   * Handles `GET /health` by verifying PostgreSQL connectivity via `store.ping()`.
   * Returns `200 OK` when PostgreSQL is reachable, or `503 Service Unavailable` when down.
   *
   * @returns {Promise<{ statusCode: number, payload: object }>} Health status response.
   */
  async function handleHealth() {
    const timestamp = new Date().toISOString();

    try {
      if (typeof store?.ping === 'function') {
        await store.ping();
      }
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
