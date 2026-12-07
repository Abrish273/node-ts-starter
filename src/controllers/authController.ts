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

function toSuccessRouteResult<T>(message: string, internalCode: string, data: T): RouteResult {
  const payload = ResponseHandler.ok(message, internalCode, data);
  return { statusCode: payload.statusCode, payload };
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
    return toSuccessRouteResult(
      'Login successful',
      InternalCodes.AUTH_LOGIN_SUCCESS,
      await authService.login(ctx.body as LoginCredentials),
    );
  }

  /**
   * Handles `POST /auth/refresh` with validated refresh token.
   *
   * @param ctx - Request context.
   * @returns HTTP 200 response with new token pair.
   */
  async function handleRefresh(ctx: RequestContext): Promise<RouteResult> {
    return toSuccessRouteResult(
      'Token refreshed',
      InternalCodes.AUTH_REFRESH_SUCCESS,
      await authService.refresh(ctx.body as RefreshTokenRequest),
    );
  }

  /**
   * Handles `POST /auth/logout` with validated refresh token.
   *
   * @param ctx - Request context.
   * @returns HTTP 200 response with revocation status.
   */
  async function handleLogout(ctx: RequestContext): Promise<RouteResult> {
    return toSuccessRouteResult(
      'Logout successful',
      InternalCodes.AUTH_LOGOUT_SUCCESS,
      await authService.logout(ctx.body as RefreshTokenRequest),
    );
  }

  return { handleLogin, handleRefresh, handleLogout };
}
