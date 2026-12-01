import type { ServerResponse } from 'node:http';

import { AppError } from '../utils/errors.js';
import { ResponseHandler, InternalCodes } from '../utils/response.js';
import { logger } from '../logger/logger.js';

/**
 * Map AppError codes to internal tracking codes
 */
function getInternalCodeForError(errorCode: string): string {
  const mapping: Record<string, string> = {
    VALIDATION_ERROR: InternalCodes.VAL_INPUT_ERROR,
    UNAUTHORIZED: InternalCodes.AUTH_TOKEN_INVALID,
    FORBIDDEN: InternalCodes.AUTHZ_FORBIDDEN,
    NOT_FOUND: InternalCodes.SYS_NOT_FOUND,
    PAYLOAD_TOO_LARGE: InternalCodes.VAL_PAYLOAD_TOO_LARGE,
    RATE_LIMITED: InternalCodes.RATE_LIMIT_EXCEEDED,
  };
  return mapping[errorCode] || InternalCodes.SYS_INTERNAL_ERROR;
}

/**
 * Serializes any thrown error into a consistent, safe JSON error envelope
 * with internal tracking codes and logs unexpected (non-operational) failures
 * without leaking stack traces to clients.
 *
 * @param err - Caught error from route, middleware, or parser.
 * @param res - Outgoing HTTP response.
 * @param requestId - Correlation ID for the current request.
 * @param _logger - Kept for backwards compatibility (unused, uses module logger).
 */
export function sendErrorResponse(
  err: unknown,
  res: ServerResponse,
  requestId: string,
  _logger?: unknown,
): void {
  const isOperational = err instanceof AppError && err.isOperational;
  const statusCode = isOperational ? err.statusCode : 500;
  const code = isOperational ? err.code : 'INTERNAL_ERROR';
  const message = isOperational ? err.message : 'An unexpected internal error occurred';
  const details = isOperational ? err.details : [];
  const internalCode = isOperational
    ? getInternalCodeForError(err.code)
    : InternalCodes.SYS_INTERNAL_ERROR;

  if (statusCode >= 500) {
    logger.error(
      {
        event: 'http.request.error',
        requestId,
        statusCode,
        code,
        internalCode,
        err: err instanceof Error ? err : new Error(String(err)),
      },
      'Unhandled request failure',
    );
  } else {
    logger.warn(
      {
        event: 'http.request.rejected',
        requestId,
        statusCode,
        code,
        internalCode,
        message,
      },
      'Request rejected',
    );
  }

  if (res.headersSent) {
    return;
  }

  // Create standardized error response with internal code
  const errorResponse =
    statusCode === 400
      ? ResponseHandler.badRequest(message, internalCode, details, requestId)
      : statusCode === 401
        ? ResponseHandler.unauthorized(message, internalCode, requestId)
        : statusCode === 403
          ? ResponseHandler.forbidden(message, internalCode, requestId)
          : statusCode === 404
            ? ResponseHandler.notFound(message, internalCode, requestId)
            : statusCode === 429
              ? ResponseHandler.tooManyRequests(message, internalCode, requestId)
              : ResponseHandler.error(statusCode, message, code, internalCode, details, requestId);

  res.statusCode = errorResponse.statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('x-request-id', requestId);
  res.end(JSON.stringify(errorResponse));
}
