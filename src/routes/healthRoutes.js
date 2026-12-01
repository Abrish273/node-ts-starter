/**
 * Registers public health-check routes reporting API and PostgreSQL status.
 *
 * @param {{ handleHealth: () => Promise<object> }} healthController - Health controller handlers.
 * @returns {Array<{ method: string, path: string, auth: boolean, parseBody: boolean, handler: () => Promise<object> }>} Route definitions.
 */
export function createHealthRoutes(healthController) {
  return [
    {
      method: 'GET',
      path: '/health',
      auth: false,
      parseBody: false,
      handler: () => healthController.handleHealth(),
    },
  ];
}
