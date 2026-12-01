/**
 * Response handler utilities following Harbor guide
 * Every response (success or error) includes an internal code for tracking
 */

/**
 * Internal code format: AREA_ACTION_SEQUENCE
 * Examples: AUTH_LOGIN_2001, RES_CREATE_3001, VAL_INPUT_4001
 */
export interface ResponseEnvelope<T = unknown> {
  statusCode: number;
  message: string;
  data?: T;
  timestamp: string;
  internalCode: string;
}

/**
 * Error response envelope
 */
export interface ErrorResponseEnvelope {
  statusCode: number;
  message: string;
  code: string;
  details?: Array<{ field: string; message: string }>;
  timestamp: string;
  internalCode: string;
  requestId?: string;
}

/**
 * Internal code registry
 * Organized by domain area for easy maintenance
 */
export const InternalCodes = {
  // Authentication (2xxx)
  AUTH_LOGIN_SUCCESS: 'AUTH_LOGIN_2001',
  AUTH_LOGIN_FAILED: 'AUTH_LOGIN_2002',
  AUTH_REFRESH_SUCCESS: 'AUTH_REFRESH_2003',
  AUTH_REFRESH_FAILED: 'AUTH_REFRESH_2004',
  AUTH_LOGOUT_SUCCESS: 'AUTH_LOGOUT_2005',
  AUTH_TOKEN_INVALID: 'AUTH_TOKEN_2006',
  AUTH_TOKEN_EXPIRED: 'AUTH_TOKEN_2007',

  // Resources (3xxx)
  RES_LIST_SUCCESS: 'RES_LIST_3001',
  RES_CREATE_SUCCESS: 'RES_CREATE_3002',
  RES_UPDATE_SUCCESS: 'RES_UPDATE_3003',
  RES_DELETE_SUCCESS: 'RES_DELETE_3004',
  RES_NOT_FOUND: 'RES_NOTFOUND_3005',

  // Validation (4xxx)
  VAL_INPUT_ERROR: 'VAL_INPUT_4001',
  VAL_SCHEMA_ERROR: 'VAL_SCHEMA_4002',
  VAL_PAYLOAD_TOO_LARGE: 'VAL_PAYLOAD_4003',

  // Authorization (5xxx)
  AUTHZ_FORBIDDEN: 'AUTHZ_FORBIDDEN_5001',
  AUTHZ_INSUFFICIENT_PERMISSIONS: 'AUTHZ_INSUFFICIENT_5002',

  // Rate Limiting (6xxx)
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_6001',

  // System (9xxx)
  SYS_INTERNAL_ERROR: 'SYS_INTERNAL_9001',
  SYS_NOT_FOUND: 'SYS_NOTFOUND_9002',
  SYS_SERVICE_UNAVAILABLE: 'SYS_UNAVAILABLE_9003',
} as const;

/**
 * Create a successful response envelope
 *
 * @param statusCode - HTTP status code (200, 201, etc.)
 * @param message - Human-readable success message
 * @param internalCode - Internal tracking code
 * @param data - Response payload (optional)
 * @returns Standardized response envelope
 */
export function createSuccessResponse<T>(
  statusCode: number,
  message: string,
  internalCode: string,
  data?: T,
): ResponseEnvelope<T> {
  return {
    statusCode,
    message,
    ...(data !== undefined && { data }),
    timestamp: new Date().toISOString(),
    internalCode,
  };
}

/**
 * Create an error response envelope
 *
 * @param statusCode - HTTP status code (400, 401, 403, 404, 500, etc.)
 * @param message - Safe, human-readable error message
 * @param code - Machine-readable error code (e.g., UNAUTHORIZED)
 * @param internalCode - Internal tracking code
 * @param details - Optional field-level validation details
 * @param requestId - Optional request ID for correlation
 * @returns Standardized error response envelope
 */
export function createErrorResponse(
  statusCode: number,
  message: string,
  code: string,
  internalCode: string,
  details?: Array<{ field: string; message: string }>,
  requestId?: string,
): ErrorResponseEnvelope {
  return {
    statusCode,
    message,
    code,
    ...(details && details.length > 0 && { details }),
    timestamp: new Date().toISOString(),
    internalCode,
    ...(requestId && { requestId }),
  };
}

/**
 * Response handler class for consistent API responses
 */
export class ResponseHandler {
  /**
   * Send success response
   */
  static success<T>(
    statusCode: number,
    message: string,
    internalCode: string,
    data?: T,
  ): ResponseEnvelope<T> {
    return createSuccessResponse(statusCode, message, internalCode, data);
  }

  /**
   * Send error response
   */
  static error(
    statusCode: number,
    message: string,
    code: string,
    internalCode: string,
    details?: Array<{ field: string; message: string }>,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(statusCode, message, code, internalCode, details, requestId);
  }

  /**
   * Send 200 OK response
   */
  static ok<T>(message: string, internalCode: string, data?: T): ResponseEnvelope<T> {
    return createSuccessResponse(200, message, internalCode, data);
  }

  /**
   * Send 201 Created response
   */
  static created<T>(message: string, internalCode: string, data: T): ResponseEnvelope<T> {
    return createSuccessResponse(201, message, internalCode, data);
  }

  /**
   * Send 400 Bad Request response
   */
  static badRequest(
    message: string,
    internalCode: string,
    details?: Array<{ field: string; message: string }>,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(400, message, 'BAD_REQUEST', internalCode, details, requestId);
  }

  /**
   * Send 401 Unauthorized response
   */
  static unauthorized(
    message: string,
    internalCode: string,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(401, message, 'UNAUTHORIZED', internalCode, undefined, requestId);
  }

  /**
   * Send 403 Forbidden response
   */
  static forbidden(
    message: string,
    internalCode: string,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(403, message, 'FORBIDDEN', internalCode, undefined, requestId);
  }

  /**
   * Send 404 Not Found response
   */
  static notFound(
    message: string,
    internalCode: string,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(404, message, 'NOT_FOUND', internalCode, undefined, requestId);
  }

  /**
   * Send 429 Too Many Requests response
   */
  static tooManyRequests(
    message: string,
    internalCode: string,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(
      429,
      message,
      'TOO_MANY_REQUESTS',
      internalCode,
      undefined,
      requestId,
    );
  }

  /**
   * Send 500 Internal Server Error response
   */
  static internalError(
    message: string,
    internalCode: string,
    requestId?: string,
  ): ErrorResponseEnvelope {
    return createErrorResponse(
      500,
      message,
      'INTERNAL_SERVER_ERROR',
      internalCode,
      undefined,
      requestId,
    );
  }
}
