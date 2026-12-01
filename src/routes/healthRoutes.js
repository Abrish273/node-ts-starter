import { handleHealth } from '../controllers/healthController.js';

/**
 * Registers public health-check routes.
 *
 * @returns {Array<{ method: string, path: string, auth: boolean, parseBody: boolean, handler: () => Promise<object> }>} Route definitions.
 */
export function createHealthRoutes() {
  return [
    {
      method: 'GET',
      path: '/health',
      auth: false,
      parseBody: false,
      handler: () => handleHealth(),
    },
  ];
}
