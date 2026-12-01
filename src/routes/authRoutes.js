/**
 * Registers authentication and token lifecycle routes.
 *
 * @param {{
 *   handleLogin: (ctx: { body: unknown }) => Promise<object>,
 *   handleRefresh: (ctx: { body: unknown }) => Promise<object>,
 *   handleLogout: (ctx: { body: unknown }) => Promise<object>
 * }} authController - Auth controller handlers.
 * @returns {Array<{
 *   method: string,
 *   path: string,
 *   auth: boolean,
 *   rateLimited?: boolean,
 *   parseBody: boolean,
 *   handler: (ctx: { body: unknown }) => Promise<object>
 * }>} Route definitions.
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
    {
      method: 'POST',
      path: '/auth/refresh',
      auth: false,
      rateLimited: true,
      parseBody: true,
      handler: (ctx) => authController.handleRefresh(ctx),
    },
    {
      method: 'POST',
      path: '/auth/logout',
      auth: false,
      parseBody: true,
      handler: (ctx) => authController.handleLogout(ctx),
    },
  ];
}
