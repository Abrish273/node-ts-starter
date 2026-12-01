import {
  generateRefreshToken,
  hashToken,
  signJwt,
  verifyPassword,
} from '../utils/crypto.js';
import { unauthorizedError } from '../utils/errors.js';
import { getPermissionsForRole } from '../middleware/rbac.js';

/**
 * Creates the authentication service responsible for credential verification,
 * short-lived JWT issuance, and rotating refresh token lifecycle.
 *
 * @param {{
 *   findUserByEmail: (email: string) => Promise<object | null>,
 *   findUserById: (id: string) => Promise<object | null>,
 *   createRefreshToken: (input: { userId: string, tokenHash: string, expiresAt: Date }) => Promise<void>,
 *   findRefreshTokenByHash: (tokenHash: string) => Promise<object | null>,
 *   revokeRefreshToken: (tokenHash: string) => Promise<boolean>
 * }} store - User and refresh-token repository.
 * @param {{ jwtSecret: string, jwtExpiresInSeconds: number, refreshTokenTtlSeconds: number }} config - Runtime auth configuration.
 * @returns {{
 *   login: (credentials: { email: string, password: string }) => Promise<object>,
 *   refresh: (input: { refreshToken: string }) => Promise<object>,
 *   logout: (input: { refreshToken: string }) => Promise<{ revoked: boolean }>
 * }} Auth service.
 */
export function createAuthService(store, config) {
  /**
   * Issues a new access JWT and rotating refresh token pair for a verified user.
   *
   * @param {object} user - Active user record with role.
   * @returns {Promise<object>} Token response payload.
   */
  async function issueTokenPair(user) {
    const permissions = [...getPermissionsForRole(user.role)];
    const accessToken = signJwt(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        permissions,
      },
      config.jwtSecret,
      config.jwtExpiresInSeconds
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
   * @param {{ email: string, password: string }} credentials - Validated login payload.
   * @returns {Promise<object>} Token response with user summary.
   */
  async function login({ email, password }) {
    const user = await store.findUserByEmail(email);
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      throw unauthorizedError('Invalid email or password');
    }

    return issueTokenPair(user);
  }

  /**
   * Rotates a valid, unrevoked refresh token for a fresh access/refresh token pair.
   *
   * @param {{ refreshToken: string }} input - Validated refresh token payload.
   * @returns {Promise<object>} Newly issued token pair.
   */
  async function refresh({ refreshToken }) {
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
   * @param {{ refreshToken: string }} input - Validated refresh token payload.
   * @returns {Promise<{ revoked: boolean }>} Revocation outcome.
   */
  async function logout({ refreshToken }) {
    const revoked = await store.revokeRefreshToken(hashToken(refreshToken));
    return { revoked };
  }

  return { login, refresh, logout };
}
