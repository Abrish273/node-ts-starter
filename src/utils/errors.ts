/**
 * Structured field-level validation error detail.
 */
export interface ValidationDetail {
  field: string;
  message: string;
}

/**
 * Base operational error for predictable HTTP API error responses.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: ValidationDetail[];
  public readonly isOperational: boolean = true;

  /**
   * Creates a structured application error.
   *
   * @param statusCode - HTTP status code (e.g. 400, 401, 403, 404).
   * @param code - Machine-readable error code (e.g. VALIDATION_ERROR).
   * @param message - Safe, human-readable error message.
   * @param details - Optional field-level validation details.
   */
  constructor(
    statusCode: number,
    code: string,
    message: string,
    details: ValidationDetail[] = [],
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * Creates a 400 Bad Request validation error.
 *
 * @param message - Summary of validation failure.
 * @param details - List of field-level validation errors.
 * @returns AppError instance
 */
export function validationError(
  message: string,
  details: ValidationDetail[] = [],
): AppError {
  return new AppError(400, 'VALIDATION_ERROR', message, details);
}

/**
 * Creates a 401 Unauthorized error for missing or invalid credentials/tokens.
 *
 * @param message - Error summary.
 * @returns AppError instance
 */
export function unauthorizedError(message: string = 'Authentication required'): AppError {
  return new AppError(401, 'UNAUTHORIZED', message);
}

/**
 * Creates a 403 Forbidden error for deny-by-default RBAC rejections.
 *
 * @param message - Error summary.
 * @returns AppError instance
 */
export function forbiddenError(message: string = 'Insufficient permissions'): AppError {
  return new AppError(403, 'FORBIDDEN', message);
}

/**
 * Creates a 404 Not Found error for unknown routes or resources.
 *
 * @param message - Error summary.
 * @returns AppError instance
 */
export function notFoundError(message: string = 'Route not found'): AppError {
  return new AppError(404, 'NOT_FOUND', message);
}

/**
 * Creates a 413 Payload Too Large error when request body exceeds configured limit.
 *
 * @param limitBytes - Maximum allowed body size in bytes.
 * @returns AppError instance
 */
export function payloadTooLargeError(limitBytes: number): AppError {
  return new AppError(413, 'PAYLOAD_TOO_LARGE', `Request body exceeds ${limitBytes} bytes`);
}

/**
 * Creates a 429 Too Many Requests error when rate limits are exceeded.
 *
 * @param retryAfterSeconds - Seconds until the rate limit window resets.
 * @returns AppError instance
 */
export function rateLimitedError(retryAfterSeconds: number): AppError {
  return new AppError(
    429,
    'RATE_LIMITED',
    `Too many requests. Retry after ${retryAfterSeconds} seconds`,
  );
}
