import { signJwt, verifyPassword } from '../utils/crypto.js';
import { unauthorizedError } from '../utils/errors.js';
import { getPermissionsForRole } from '../middleware/rbac.js';

/**
 * Creates the authentication service responsible for credential verification
 * and JWT issuance.
 *
 * @param {{ findUserByEmail: (email: string) => Promise<object | null> }} store - User repository.
 * @param {{ jwtSecret: string, jwtExpiresInSeconds: number }} config - Runtime auth configuration.
 * @returns {{ login: (credentials: { email: string, password: string }) => Promise<object> }} Auth service.
 */
export function createAuthService(store, config) {
  /**
   * Authenticates a user with email and password and returns a signed Bearer JWT.
   * Always returns generic `401 UNAUTHORIZED` on bad email, bad password, or inactive account
   * to avoid user enumeration.
   *
   * @param {{ email: string, password: string }} credentials - Validated login payload.
   * @returns {Promise<object>} Token response with user summary.
   */
  async function login({ email, password }) {
    const user = await store.findUserByEmail(email);
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      throw unauthorizedError('Invalid email or password');
    }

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

    return {
      accessToken,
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

  return { login };
}
