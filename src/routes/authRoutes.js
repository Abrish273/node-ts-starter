import { validateBody } from '../middleware/validate.js';
import { loginSchema, refreshTokenSchema } from '../validators/schemas.js';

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
