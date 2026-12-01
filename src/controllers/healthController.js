/**
 * Handles `GET /health` liveness check.
 *
 * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 service health status.
 */
export async function handleHealth() {
  return {
    statusCode: 200,
    payload: {
      status: 'ok',
      service: 'nodejs-api-starter',
      timestamp: new Date().toISOString(),
    },
  };
}
