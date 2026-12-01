import { validateLoginInput, validateRefreshTokenInput } from '../validators/schemas.js';

/**
 * Creates HTTP handlers for authentication and token lifecycle routes.
 *
 * @param {{
 *   login: (credentials: { email: string, password: string }) => Promise<object>,
 *   refresh: (input: { refreshToken: string }) => Promise<object>,
 *   logout: (input: { refreshToken: string }) => Promise<{ revoked: boolean }>
 * }} authService - Auth service.
 * @returns {{
 *   handleLogin: (ctx: { body: unknown }) => Promise<{ statusCode: number, payload: object }>,
 *   handleRefresh: (ctx: { body: unknown }) => Promise<{ statusCode: number, payload: object }>,
 *   handleLogout: (ctx: { body: unknown }) => Promise<{ statusCode: number, payload: object }>
 * }} Controller handlers.
 */
export function createAuthController(authService) {
  /**
   * Handles `POST /auth/login` by validating credentials and issuing tokens.
   *
   * @param {{ body: unknown }} ctx - Request context containing parsed JSON body.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response payload.
   */
  async function handleLogin(ctx) {
    const credentials = validateLoginInput(ctx.body);
    const result = await authService.login(credentials);
    return { statusCode: 200, payload: result };
  }

  /**
   * Handles `POST /auth/refresh` by rotating a valid refresh token.
   *
   * @param {{ body: unknown }} ctx - Request context containing parsed JSON body.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response with new tokens.
   */
  async function handleRefresh(ctx) {
    const input = validateRefreshTokenInput(ctx.body);
    const result = await authService.refresh(input);
    return { statusCode: 200, payload: result };
  }

  /**
   * Handles `POST /auth/logout` by revoking the supplied refresh token.
   *
   * @param {{ body: unknown }} ctx - Request context containing parsed JSON body.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 revocation confirmation.
   */
  async function handleLogout(ctx) {
    const input = validateRefreshTokenInput(ctx.body);
    const result = await authService.logout(input);
    return { statusCode: 200, payload: result };
  }

  return { handleLogin, handleRefresh, handleLogout };
}
