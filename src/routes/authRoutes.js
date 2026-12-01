/**
 * Registers authentication routes.
 *
 * @param {{ handleLogin: (ctx: { body: unknown }) => Promise<object> }} authController - Auth controller handlers.
 * @returns {Array<{ method: string, path: string, auth: boolean, parseBody: boolean, handler: (ctx: { body: unknown }) => Promise<object> }>} Route definitions.
 */
export function createAuthRoutes(authController) {
  return [
    {
      method: 'POST',
      path: '/auth/login',
      auth: false,
      rateLimited: true,
      parseBody: true,
      handler: (ctx) => authController.handleLogin(ctx),
    },
  ];
}
