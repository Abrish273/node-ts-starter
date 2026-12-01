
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
