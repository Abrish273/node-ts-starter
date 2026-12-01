import { rateLimitedError } from '../utils/errors.js';

/**
 * Extracts a client identifier from the incoming request for rate-limit bucketing.
 *
 * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
 * @returns {string} Client IP or fallback key.
 */
function getClientKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Creates an in-memory fixed-window rate limiter with bounded bucket pruning.
 * Throws `429 RATE_LIMITED` and sets `Retry-After` when a client exceeds `maxAttempts`.
 *
 * @param {{ windowMs: number, maxAttempts: number }} options - Rate limit window and max attempts.
 * @returns {{ check: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void }} Limiter middleware.
 */
export function createRateLimiter({ windowMs, maxAttempts }) {
  /** @type {Map<string, { count: number, resetAt: number }>} */
  const buckets = new Map();

  /**
   * Checks and increments the request counter for the caller's IP address.
   *
   * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
   * @param {import('node:http').ServerResponse} res - Outgoing HTTP response.
   */
  function check(req, res) {
    const now = Date.now();
    const key = getClientKey(req);

    // Prune expired buckets when map grows to keep memory bounded.
    if (buckets.size > 1000) {
      for (const [bucketKey, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(bucketKey);
        }
      }
    }

    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxAttempts - entry.count);
    res.setHeader('X-RateLimit-Limit', String(maxAttempts));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > maxAttempts) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      throw rateLimitedError(retryAfterSeconds);
    }
  }

  return { check };
}
