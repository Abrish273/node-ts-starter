import { AppError } from '../utils/errors.js';

/**
 * Serializes any thrown error into a consistent, safe JSON error envelope
 * and logs unexpected (non-operational) failures without leaking stack traces to clients.
 *
 * @param {unknown} err - Caught error from route, middleware, or parser.
 * @param {import('node:http').ServerResponse} res - Outgoing HTTP response.
 * @param {string} requestId - Correlation ID for the current request.
 * @param {{ error: (msg: string, meta?: object) => void, warn: (msg: string, meta?: object) => void }} logger - Structured logger.
 */
export function sendErrorResponse(err, res, requestId, logger) {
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
    })
  );
}
