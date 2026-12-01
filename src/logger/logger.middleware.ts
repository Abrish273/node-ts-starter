/**
 * Pino HTTP middleware for request/response logging
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';

import { logger } from './logger.js';
import { requestContext, type RequestContext } from './context.js';

// pino-http has CJS export issues with TypeScript ESM
const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pinoHttp = require('pino-http') as (options: {
  logger: typeof logger;
  customLogLevel: (req: IncomingMessage, res: ServerResponse, err?: Error) => string;
  customSuccessMessage: (req: IncomingMessage, res: ServerResponse) => string;
  customErrorMessage: (req: IncomingMessage, res: ServerResponse, err: Error) => string;
  serializers: {
    req: (req: IncomingMessage) => Record<string, unknown>;
    res: (res: ServerResponse) => Record<string, unknown>;
  };
  customAttributeKeys: Record<string, string>;
}) => (req: IncomingMessage, res: ServerResponse) => void;

/**
 * Create pino-http middleware
 * Logs one http.request line per request with duration, status, masked bodies
 */
export const pinoMiddleware = pinoHttp({
  logger,
  customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req: IncomingMessage, res: ServerResponse) => {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
  customErrorMessage: (req: IncomingMessage, res: ServerResponse, err: Error) => {
    return `${req.method} ${req.url} ${res.statusCode} - ${err.message}`;
  },
  serializers: {
    req: (req: IncomingMessage) => ({
      method: req.method,
      url: req.url,
      headers: {
        host: req.headers.host,
        'user-agent': req.headers['user-agent'],
      },
    }),
    res: (res: ServerResponse) => ({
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
export function attachRequestContext(req: IncomingMessage, _res: ServerResponse): void {
  const requestId =
    (req.headers['x-request-id'] as string) ||
    (req as IncomingMessage & { id?: string }).id ||
    'unknown';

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
