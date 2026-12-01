import { unauthorizedError } from '../utils/errors.js';
import { verifyJwt } from '../utils/crypto.js';

/**
 * Extracts and verifies a Bearer JWT from the `Authorization` header.
 * Throws `401 UNAUTHORIZED` if the header is missing, malformed, or expired.
 *
 * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
 * @param {string} jwtSecret - HMAC signing secret from runtime config.
 * @returns {{ id: string, email: string, role: string, permissions: string[] }} Authenticated user claims.
 */
export function authenticateRequest(req, jwtSecret) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    throw unauthorizedError('Missing or malformed Authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw unauthorizedError('Missing bearer token');
  }

  const payload = verifyJwt(token, jwtSecret);
  if (!payload || typeof payload.sub !== 'string' || typeof payload.role !== 'string') {
    throw unauthorizedError('Invalid or expired access token');
  }

  return {
    id: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    role: payload.role,
    permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
  };
}
