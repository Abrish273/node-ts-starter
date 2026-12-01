import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Encodes a string or Buffer to base64url without padding.
 *
 * @param {string | Buffer} input - Raw value to encode.
 * @returns {string} Base64url-encoded string.
 */
function toBase64Url(input) {
  return Buffer.from(input).toString('base64url');
}

/**
 * Hashes a plaintext password using scrypt with a random 16-byte salt.
 *
 * @param {string} password - Plaintext password.
 * @returns {string} Stored hash in `saltHex:derivedKeyHex` format.
 */
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

/**
 * Verifies a plaintext password against a stored `saltHex:derivedKeyHex` hash
 * using constant-time comparison to prevent timing side-channel attacks.
 *
 * @param {string} password - Candidate plaintext password.
 * @param {string} storedHash - Stored hash from user record.
 * @returns {boolean} True when password matches.
 */
export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, keyHex] = parts;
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
 * @param {object} payload - Claims to embed in token body.
 * @param {string} secret - HMAC signing secret.
 * @param {number} expiresInSeconds - Token lifetime in seconds.
 * @returns {string} Compact JWT string (`header.payload.signature`).
 */
export function signJwt(payload, secret, expiresInSeconds) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = toBase64Url(
    JSON.stringify({
      ...payload,
      iat: nowSeconds,
      exp: nowSeconds + expiresInSeconds,
    })
  );
  const signingInput = `${header}.${body}`;
  const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${signature}`;
}

/**
 * Verifies an HS256 JWT signature and expiration claim.
 *
 * @param {string} token - Compact JWT string.
 * @param {string} secret - HMAC signing secret.
 * @returns {object | null} Decoded payload if valid and unexpired, otherwise null.
 */
export function verifyJwt(token, secret) {
  if (typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = createHmac('sha256', secret).update(signingInput).digest();

  let actualSig;
  try {
    actualSig = Buffer.from(signatureB64, 'base64url');
  } catch {
    return null;
  }

  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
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
 * @returns {string} 256-bit base64url-encoded refresh token.
 */
export function generateRefreshToken() {
  return randomBytes(32).toString('base64url');
}

/**
 * Computes a deterministic SHA-256 hex digest of an opaque token
 * for safe storage and lookup in PostgreSQL.
 *
 * @param {string} token - Raw opaque refresh token.
 * @returns {string} 64-character lowercase hex digest.
 */
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
