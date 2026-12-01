import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Applies defensive HTTP security headers and strict CORS allow-list headers.
 * Denies cross-origin browser requests by default unless `corsOrigin` matches the request Origin.
 *
 * @param req - Incoming HTTP request.
 * @param res - Outgoing HTTP response.
 * @param corsOrigin - Comma-separated allowed origins (empty string denies CORS).
 */
export function applySecurityHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  corsOrigin: string = '',
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'");

  const requestOrigin = req.headers.origin;
  if (typeof requestOrigin === 'string' && corsOrigin) {
    const allowedOrigins = corsOrigin
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (allowedOrigins.includes(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type, x-request-id',
      );
    }
  }
}
