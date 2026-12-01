/**
 * Creates HTTP handlers for authentication and token lifecycle routes.
 * Expects `ctx.body` to be pre-validated by route validation middleware.
 *
 * @param {{
 *   login: (credentials: { email: string, password: string }) => Promise<object>,
 *   refresh: (input: { refreshToken: string }) => Promise<object>,
 *   logout: (input: { refreshToken: string }) => Promise<{ revoked: boolean }>
 * }} authService - Auth service.
 * @returns {{
 *   handleLogin: (ctx: { body: { email: string, password: string } }) => Promise<{ statusCode: number, payload: object }>,
 *   handleRefresh: (ctx: { body: { refreshToken: string } }) => Promise<{ statusCode: number, payload: object }>,
 *   handleLogout: (ctx: { body: { refreshToken: string } }) => Promise<{ statusCode: number, payload: object }>
 * }} Controller handlers.
 */
export function createAuthController(authService) {
  /**
   * Handles `POST /auth/login` using middleware-validated credentials.
   *
   * @param {{ body: { email: string, password: string } }} ctx - Request context.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response payload.
   */
  async function handleLogin(ctx) {
    const result = await authService.login(ctx.body);
    return { statusCode: 200, payload: result };
  }

  /**
   * Handles `POST /auth/refresh` by rotating a middleware-validated refresh token.
   *
   * @param {{ body: { refreshToken: string } }} ctx - Request context.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response with new tokens.
   */
  async function handleRefresh(ctx) {
    const result = await authService.refresh(ctx.body);
    return { statusCode: 200, payload: result };
  }

  /**
   * Handles `POST /auth/logout` by revoking a middleware-validated refresh token.
   *
   * @param {{ body: { refreshToken: string } }} ctx - Request context.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 revocation confirmation.
   */
  async function handleLogout(ctx) {
    const result = await authService.logout(ctx.body);
    return { statusCode: 200, payload: result };
  }

  return { handleLogin, handleRefresh, handleLogout };
}
