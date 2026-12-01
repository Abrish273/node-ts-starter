import type { AuthService } from '../services/authService.js';
import type { RequestContext, RouteResult } from '../types/http.js';
import type { LoginCredentials, RefreshTokenRequest } from '../types/index.js';
import { ResponseHandler, InternalCodes } from '../utils/response.js';

/**
 * Auth controller interface.
 */
export interface AuthController {
  handleLogin: (ctx: RequestContext) => Promise<RouteResult>;
  handleRefresh: (ctx: RequestContext) => Promise<RouteResult>;
  handleLogout: (ctx: RequestContext) => Promise<RouteResult>;
}

/**
 * Creates HTTP handlers for authentication routes.
 *
 * @param authService - Authentication service.
 * @returns Auth controller.
 */
export function createAuthController(authService: AuthService): AuthController {
  /**
   * Handles `POST /auth/login` with validated credentials.
   *
   * @param ctx - Request context.
   * @returns HTTP 200 response with token pair.
   */
  async function handleLogin(ctx: RequestContext): Promise<RouteResult> {
    const result = await authService.login(ctx.body as LoginCredentials);
    const response = ResponseHandler.ok(
      'Login successful',
      InternalCodes.AUTH_LOGIN_SUCCESS,
      result,
    );
    return { statusCode: response.statusCode, payload: response };
  }

  /**
   * Handles `POST /auth/refresh` with validated refresh token.
   *
   * @param ctx - Request context.
   * @returns HTTP 200 response with new token pair.
   */
  async function handleRefresh(ctx: RequestContext): Promise<RouteResult> {
    const result = await authService.refresh(ctx.body as RefreshTokenRequest);
    const response = ResponseHandler.ok(
      'Token refreshed',
      InternalCodes.AUTH_REFRESH_SUCCESS,
      result,
    );
    return { statusCode: response.statusCode, payload: response };
  }

  /**
   * Handles `POST /auth/logout` with validated refresh token.
   *
   * @param ctx - Request context.
   * @returns HTTP 200 response with revocation status.
   */
  async function handleLogout(ctx: RequestContext): Promise<RouteResult> {
    const result = await authService.logout(ctx.body as RefreshTokenRequest);
    const response = ResponseHandler.ok(
      'Logout successful',
      InternalCodes.AUTH_LOGOUT_SUCCESS,
      result,
    );
    return { statusCode: response.statusCode, payload: response };
  }

  return { handleLogin, handleRefresh, handleLogout };
}
