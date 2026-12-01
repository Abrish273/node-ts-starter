import type { ServerResponse } from 'node:http';

import { AppError } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';

/**
 * Serializes any thrown error into a consistent, safe JSON error envelope
 * and logs unexpected (non-operational) failures without leaking stack traces to clients.
 *
 * @param err - Caught error from route, middleware, or parser.
 * @param res - Outgoing HTTP response.
 * @param requestId - Correlation ID for the current request.
 * @param logger - Structured logger.
 */
export function sendErrorResponse(
  err: unknown,
  res: ServerResponse,
  requestId: string,
  logger: Logger,
): void {
  const isOperational = err instanceof AppError && err.isOperational;
  const statusCode = isOperational ? err.statusCode : 500;
  const code = isOperational ? err.code : 'INTERNAL_ERROR';
  const message = isOperational ? err.message : 'An unexpected internal error occurred';
  const details = isOperational ? err.details : [];

  if (statusCode >= 500) {
    logger.error('Unhandled request failure', {
      requestId,
      statusCode,
      code,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  } else {
    logger.warn('Request rejected', {
      requestId,
      statusCode,
      code,
      errorMessage: message,
    });
  }

  if (res.headersSent) {
    return;
  }

  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('x-request-id', requestId);
  res.end(
    JSON.stringify({
      error: {
        code,
        message,
        details,
        requestId,
      },
    }),
  );
}
