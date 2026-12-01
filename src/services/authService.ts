import { generateRefreshToken, hashToken, signJwt, verifyPassword } from '../utils/crypto.js';
import { unauthorizedError } from '../utils/errors.js';
import { getPermissionsForRole } from '../middleware/rbac.js';
import { auditUserLogin, auditUserLogout } from '../utils/audit.js';
import type { PostgresStore } from '../repositories/postgresStore.js';
import type { AppConfig } from '../config/env.js';
import type { LoginCredentials, RefreshTokenRequest, User } from '../types/index.js';

/**
 * Token pair response.
 */
export interface TokenPairResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: {
    id: string;
    email: string;
    role: string;
    permissions: string[];
  };
}

/**
 * Logout response.
 */
export interface LogoutResponse {
  revoked: boolean;
}

/**
 * Auth service interface.
 */
export interface AuthService {
  login: (credentials: LoginCredentials) => Promise<TokenPairResponse>;
  refresh: (input: RefreshTokenRequest) => Promise<TokenPairResponse>;
  logout: (input: RefreshTokenRequest) => Promise<LogoutResponse>;
}

/**
 * Creates the authentication service responsible for credential verification,
 * short-lived JWT issuance, and rotating refresh token lifecycle.
 *
 * @param store - User and refresh-token repository.
 * @param config - Runtime auth configuration.
 * @returns Auth service.
 */
export function createAuthService(store: PostgresStore, config: AppConfig): AuthService {
  /**
   * Issues a new access JWT and rotating refresh token pair for a verified user.
   *
   * @param user - Active user record with role.
   * @returns Token response payload.
   */
  async function issueTokenPair(user: User): Promise<TokenPairResponse> {
    const permissions = [...getPermissionsForRole(user.role)];
    const accessToken = signJwt(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        permissions,
      },
      config.jwtSecret,
      config.jwtExpiresInSeconds,
    );

    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + config.refreshTokenTtlSeconds * 1000);
    await store.createRefreshToken({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: config.jwtExpiresInSeconds,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        permissions,
      },
    };
  }

  /**
   * Authenticates a user with email and password and issues an access/refresh token pair.
   *
   * @param credentials - Validated login payload.
   * @returns Token response with user summary.
   */
  async function login(credentials: LoginCredentials): Promise<TokenPairResponse> {
    const { email, password } = credentials;
    const user = await store.findUserByEmail(email);
    
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      // Audit failed login
      auditUserLogin({
        userId: user?.id || 'unknown',
        email,
        outcome: 'FAILURE',
        reason: 'invalid_credentials',
      });
      throw unauthorizedError('Invalid email or password');
    }

    // Audit successful login
    auditUserLogin({
      userId: user.id,
      email: user.email,
      outcome: 'SUCCESS',
    });

    return issueTokenPair(user);
  }

  /**
   * Rotates a valid, unrevoked refresh token for a fresh access/refresh token pair.
   *
   * @param input - Validated refresh token payload.
   * @returns Newly issued token pair.
   */
  async function refresh(input: RefreshTokenRequest): Promise<TokenPairResponse> {
    const { refreshToken } = input;
    const tokenHash = hashToken(refreshToken);
    const storedToken = await store.findRefreshTokenByHash(tokenHash);

    if (
      !storedToken ||
      storedToken.revokedAt !== null ||
      storedToken.expiresAt.getTime() <= Date.now()
    ) {
      throw unauthorizedError('Invalid or expired refresh token');
    }

    const revoked = await store.revokeRefreshToken(tokenHash);
    if (!revoked) {
      throw unauthorizedError('Refresh token has already been used');
    }

    const user = await store.findUserById(storedToken.userId);
    if (!user || !user.isActive) {
      throw unauthorizedError('Account is inactive or unavailable');
    }

    return issueTokenPair(user);
  }

  /**
   * Revokes a refresh token so it can no longer be exchanged for access tokens.
   *
   * @param input - Validated refresh token payload.
   * @returns Revocation outcome.
   */
  async function logout(input: RefreshTokenRequest): Promise<LogoutResponse> {
    const { refreshToken } = input;
    const tokenHash = hashToken(refreshToken);
    const storedToken = await store.findRefreshTokenByHash(tokenHash);
    
    // Audit logout if we know the user
    if (storedToken) {
      const user = await store.findUserById(storedToken.userId);
      if (user) {
        auditUserLogout({
          userId: user.id,
          email: user.email,
        });
      }
    }
    
    const revoked = await store.revokeRefreshToken(tokenHash);
    return { revoked };
  }

  return { login, refresh, logout };
}
