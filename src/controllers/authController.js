import { validateLoginInput } from '../validators/schemas.js';

/**
 * Creates HTTP handlers for authentication routes.
 *
 * @param {{ login: (credentials: { email: string, password: string }) => Promise<object> }} authService - Auth service.
 * @returns {{ handleLogin: (ctx: { body: unknown }) => Promise<{ statusCode: number, payload: object }> }} Controller handlers.
 */
export function createAuthController(authService) {
  /**
   * Handles `POST /auth/login` by validating credentials and issuing an access token.
   *
   * @param {{ body: unknown }} ctx - Request context containing parsed JSON body.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response payload.
   */
  async function handleLogin(ctx) {
    const credentials = validateLoginInput(ctx.body);
    const result = await authService.login(credentials);
    return {
      statusCode: 200,
      payload: result,
    };
  }

  return { handleLogin };
}
