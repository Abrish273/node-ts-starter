/**
 * Base operational error for predictable HTTP API error responses.
 */
export class AppError extends Error {
  /**
   * Creates a structured application error.
   *
   * @param {number} statusCode - HTTP status code (e.g. 400, 401, 403, 404).
   * @param {string} code - Machine-readable error code (e.g. VALIDATION_ERROR).
   * @param {string} message - Safe, human-readable error message.
   * @param {Array<object>} [details=[]] - Optional field-level validation details.
   */
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

/**
 * Creates a 400 Bad Request validation error.
 *
 * @param {string} message - Summary of validation failure.
 * @param {Array<object>} [details=[]] - List of field-level validation errors.
 * @returns {AppError}
 */
export function validationError(message, details = []) {
  return new AppError(400, 'VALIDATION_ERROR', message, details);
}

/**
 * Creates a 401 Unauthorized error for missing or invalid credentials/tokens.
 *
 * @param {string} [message='Authentication required'] - Error summary.
 * @returns {AppError}
 */
export function unauthorizedError(message = 'Authentication required') {
  return new AppError(401, 'UNAUTHORIZED', message);
}

/**
 * Creates a 403 Forbidden error for deny-by-default RBAC rejections.
 *
 * @param {string} [message='Insufficient permissions'] - Error summary.
 * @returns {AppError}
 */
export function forbiddenError(message = 'Insufficient permissions') {
  return new AppError(403, 'FORBIDDEN', message);
}

/**
 * Creates a 404 Not Found error for unknown routes or resources.
 *
 * @param {string} [message='Route not found'] - Error summary.
 * @returns {AppError}
 */
export function notFoundError(message = 'Route not found') {
  return new AppError(404, 'NOT_FOUND', message);
}

/**
 * Creates a 413 Payload Too Large error when request body exceeds configured limit.
 *
 * @param {number} limitBytes - Maximum allowed body size in bytes.
 * @returns {AppError}
 */
export function payloadTooLargeError(limitBytes) {
  return new AppError(413, 'PAYLOAD_TOO_LARGE', `Request body exceeds ${limitBytes} bytes`);
}

/**
 * Creates a 429 Too Many Requests error when rate limits are exceeded.
 *
 * @param {number} retryAfterSeconds - Seconds until the rate limit window resets.
 * @returns {AppError}
 */
export function rateLimitedError(retryAfterSeconds) {
  return new AppError(
    429,
    'RATE_LIMITED',
    `Too many requests. Retry after ${retryAfterSeconds} seconds`
  );
}
