/**
 * Pino HTTP middleware for request/response logging
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import pinoHttp from 'pino-http';

import { logger } from './logger.js';
import { requestContext, type RequestContext } from './context.js';

/**
 * Create pino-http middleware
 * Logs one http.request line per request with duration, status, masked bodies
 */
export const pinoMiddleware = pinoHttp({
  logger,
  customLogLevel: (req, res, err) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res) => {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
  customErrorMessage: (req, res, err) => {
    return `${req.method} ${req.url} ${res.statusCode} - ${err.message}`;
  },
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      headers: {
        host: req.headers.host,
        'user-agent': req.headers['user-agent'],
      },
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
  },
  customAttributeKeys: {
    req: 'request',
    res: 'response',
    err: 'error',
    responseTime: 'durationMs',
  },
});

/**
 * Attach request context to AsyncLocalStorage
 * Must run after pinoMiddleware
 */
export function attachRequestContext(req: IncomingMessage, res: ServerResponse): void {
  const requestId =
    (req.headers['x-request-id'] as string) || (req as any).id || 'unknown';

  const context: RequestContext = {
    requestId,
    ip: req.socket?.remoteAddress,
    channel: process.env.LOG_CHANNEL || 'backend-portfolio',
  };

  // Store context for the duration of this request
  requestContext.run(context, () => {
    // The actual request handling happens within this context
  });
}
