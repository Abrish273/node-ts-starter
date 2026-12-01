import type { HealthController } from '../controllers/healthController.js';
import type { Route } from '../types/http.js';

/**
 * Registers health check routes.
 *
 * @param healthController - Health controller handlers.
 * @returns Route definitions.
 */
export function createHealthRoutes(healthController: HealthController): Route[] {
  return [
    {
      method: 'GET',
      pattern: /^\/health$/,
      auth: false,
      parseBody: false,
      rateLimited: false,
      handler: () => healthController.handleHealth(),
    },
  ];
}
