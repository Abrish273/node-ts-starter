import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * JWT payload structure with standard claims.
 */
export interface JwtPayload {
  userId?: number;
  email?: string;
  role?: string;
  iat?: number;
  exp?: number;
  [key: string]: unknown;
}

/**
 * JWT header structure.
 */
interface JwtHeader {
  alg: string;
  typ: string;
}

/**
 * Encodes a string or Buffer to base64url without padding.
 *
 * @param input - Raw value to encode.
 * @returns Base64url-encoded string.
 */
function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

/**
 * Hashes a plaintext password using scrypt with a random 16-byte salt.
 *
 * @param password - Plaintext password.
 * @returns Stored hash in `saltHex:derivedKeyHex` format.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

/**
 * Verifies a plaintext password against a stored `saltHex:derivedKeyHex` hash
 * using constant-time comparison to prevent timing side-channel attacks.
 *
 * @param password - Candidate plaintext password.
 * @param storedHash - Stored hash from user record.
 * @returns True when password matches.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) {
    return false;
  }
  const expectedKey = Buffer.from(keyHex, 'hex');
  const candidateKey = scryptSync(password, salt, 64);

  if (expectedKey.length !== candidateKey.length) {
    return false;
  }
  return timingSafeEqual(expectedKey, candidateKey);
}

/**
 * Signs an HS256 JWT with issued-at (`iat`) and expiration (`exp`) claims.
 *
 * @param payload - Claims to embed in token body.
 * @param secret - HMAC signing secret.
 * @param expiresInSeconds - Token lifetime in seconds.
 * @returns Compact JWT string (`header.payload.signature`).
 */
export function signJwt(
  payload: JwtPayload,
  secret: string,
  expiresInSeconds: number,
): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = toBase64Url(
    JSON.stringify({
      ...payload,
      iat: nowSeconds,
      exp: nowSeconds + expiresInSeconds,
    }),
  );
  const signingInput = `${header}.${body}`;
  const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${signature}`;
}

/**
 * Verifies an HS256 JWT signature and expiration claim.
 *
 * @param token - Compact JWT string.
 * @param secret - HMAC signing secret.
 * @returns Decoded payload if valid and unexpired, otherwise null.
 */
export function verifyJwt(token: string, secret: string): JwtPayload | null {
  if (typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) {
    return null;
  }

  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = createHmac('sha256', secret).update(signingInput).digest();

  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(signatureB64, 'base64url');
  } catch {
    return null;
  }

  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }

  try {
    const header: JwtHeader = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8'),
    ) as JwtHeader;
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }
    const payload: JwtPayload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as JwtPayload;
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Generates a cryptographically secure opaque refresh token.
 *
 * @returns 256-bit base64url-encoded refresh token.
 */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Computes a deterministic SHA-256 hex digest of an opaque token
 * for safe storage and lookup in PostgreSQL.
 *
 * @param token - Raw opaque refresh token.
 * @returns 64-character lowercase hex digest.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
