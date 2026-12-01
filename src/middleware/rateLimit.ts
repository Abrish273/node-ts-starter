import type { IncomingMessage, ServerResponse } from 'node:http';

import { rateLimitedError } from '../utils/errors.js';
import type { RateLimitBucket, RateLimiter } from '../types/http.js';

/**
 * Rate limiter configuration.
 */
export interface RateLimiterConfig {
  windowMs: number;
  maxAttempts: number;
}

/**
 * Extracts a client identifier from the incoming request for rate-limit bucketing.
 *
 * @param req - Incoming HTTP request.
 * @returns Client IP or fallback key.
 */
function getClientKey(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const firstIp = forwarded.split(',')[0];
    return firstIp ? firstIp.trim() : 'unknown';
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Creates an in-memory fixed-window rate limiter with bounded bucket pruning.
 * Throws `429 RATE_LIMITED` and sets `Retry-After` when a client exceeds `maxAttempts`.
 *
 * @param options - Rate limit window and max attempts.
 * @returns Limiter middleware.
 */
export function createRateLimiter(options: RateLimiterConfig): RateLimiter {
  const { windowMs, maxAttempts } = options;
  const buckets = new Map<string, RateLimitBucket>();

  /**
   * Checks and increments the request counter for the caller's IP address.
   *
   * @param req - Incoming HTTP request.
   * @param res - Outgoing HTTP response.
   */
  function check(req: IncomingMessage, res: ServerResponse): void {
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
