import { validateBody } from '../middleware/validate.js';
import { loginSchema, refreshTokenSchema } from '../validators/schemas.js';

/**
 * Registers authentication and token lifecycle routes with Joi validation middleware.
 *
 * @param {{
 *   handleLogin: (ctx: { body: any }) => Promise<object>,
 *   handleRefresh: (ctx: { body: any }) => Promise<object>,
 *   handleLogout: (ctx: { body: any }) => Promise<object>
 * }} authController - Auth controller handlers.
 * @returns {Array<{
 *   method: string,
 *   path: string,
 *   auth: boolean,
 *   rateLimited?: boolean,
 *   parseBody: boolean,
 *   middlewares: Array<(ctx: any) => void | Promise<void>>,
 *   handler: (ctx: any) => Promise<object>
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
      middlewares: [validateBody(loginSchema, 'Invalid login payload')],
      handler: (ctx) => authController.handleLogin(ctx),
    },
    {
      method: 'POST',
      path: '/auth/refresh',
      auth: false,
      rateLimited: true,
      parseBody: true,
      middlewares: [validateBody(refreshTokenSchema, 'Invalid refresh token payload')],
      handler: (ctx) => authController.handleRefresh(ctx),
    },
    {
      method: 'POST',
      path: '/auth/logout',
      auth: false,
      parseBody: true,
      middlewares: [validateBody(refreshTokenSchema, 'Invalid refresh token payload')],
      handler: (ctx) => authController.handleLogout(ctx),
    },
  ];
}
