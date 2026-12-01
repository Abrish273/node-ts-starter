import { validateBody } from '../middleware/validate.js';
import { loginSchema, refreshTokenSchema } from '../validators/schemas.js';
import type { AuthController } from '../controllers/authController.js';
import type { Route } from '../types/http.js';

/**
 * Registers authentication routes.
 *
 * @param authController - Auth controller handlers.
 * @returns Route definitions.
 */
export function createAuthRoutes(authController: AuthController): Route[] {
  return [
    {
      method: 'POST',
      pattern: /^\/auth\/login$/,
      auth: false,
      rateLimited: true,
      parseBody: true,
      middlewares: [validateBody(loginSchema, 'Invalid login payload')],
      handler: (ctx) => authController.handleLogin(ctx),
    },
    {
      method: 'POST',
      pattern: /^\/auth\/refresh$/,
      auth: false,
      rateLimited: true,
      parseBody: true,
      middlewares: [validateBody(refreshTokenSchema, 'Invalid refresh token payload')],
      handler: (ctx) => authController.handleRefresh(ctx),
    },
    {
      method: 'POST',
      pattern: /^\/auth\/logout$/,
      auth: false,
      rateLimited: false,
      parseBody: true,
      middlewares: [validateBody(refreshTokenSchema, 'Invalid refresh token payload')],
      handler: (ctx) => authController.handleLogout(ctx),
    },
  ];
}
