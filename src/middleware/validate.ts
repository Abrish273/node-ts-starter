import type Joi from 'joi';

import { validationError } from '../utils/errors.js';
import { validateWithJoi } from '../validators/schemas.js';
import type { Middleware, RequestContext } from '../types/http.js';

/**
 * Creates a route middleware that validates and normalizes `ctx.body` against a Joi schema.
 * Rejects non-object JSON payloads and unknown fields with `400 VALIDATION_ERROR`.
 *
 * @param schema - Compiled Joi schema for the request body.
 * @param errorMessage - Top-level validation error message.
 * @returns Route middleware function.
 */
export function validateBody(
  schema: Joi.Schema,
  errorMessage: string = 'Invalid request payload',
): Middleware {
  return (ctx: RequestContext) => {
    if (!ctx.body || typeof ctx.body !== 'object' || Array.isArray(ctx.body)) {
      throw validationError('Request body must be a JSON object', [
        { field: 'body', message: 'Expected a JSON object' },
      ]);
    }
    ctx.body = validateWithJoi<unknown>(schema, ctx.body, errorMessage);
  };
}

/**
 * Creates a route middleware that validates and normalizes URL query parameters
 * into `ctx.query` against a Joi schema.
 *
 * @param schema - Compiled Joi schema for query parameters.
 * @param errorMessage - Top-level validation error message.
 * @returns Route middleware function.
 */
export function validateQuery(
  schema: Joi.Schema,
  errorMessage: string = 'Invalid query parameters',
): Middleware {
  return (ctx: RequestContext) => {
    const rawQuery = Object.fromEntries(ctx.url.searchParams.entries());
    ctx.query = validateWithJoi<Record<string, unknown>>(schema, rawQuery, errorMessage);
  };
}
