import { validationError } from '../utils/errors.js';
import { validateWithJoi } from '../validators/schemas.js';

/**
 * Creates a route middleware that validates and normalizes `ctx.body` against a Joi schema.
 * Rejects non-object JSON payloads and unknown fields with `400 VALIDATION_ERROR`.
 *
 * @param {import('joi').Schema} schema - Compiled Joi schema for the request body.
 * @param {string} [errorMessage='Invalid request payload'] - Top-level validation error message.
 * @returns {(ctx: { body: unknown }) => void} Route middleware function.
 */
export function validateBody(schema, errorMessage = 'Invalid request payload') {
  return (ctx) => {
    if (!ctx.body || typeof ctx.body !== 'object' || Array.isArray(ctx.body)) {
      throw validationError('Request body must be a JSON object', [
        { field: 'body', message: 'Expected a JSON object' },
      ]);
    }
    ctx.body = validateWithJoi(schema, ctx.body, errorMessage);
  };
}

/**
 * Creates a route middleware that validates and normalizes URL query parameters
 * into `ctx.query` against a Joi schema.
 *
 * @param {import('joi').Schema} schema - Compiled Joi schema for query parameters.
 * @param {string} [errorMessage='Invalid query parameters'] - Top-level validation error message.
 * @returns {(ctx: { url: URL, query: Record<string, unknown> }) => void} Route middleware function.
 */
export function validateQuery(schema, errorMessage = 'Invalid query parameters') {
  return (ctx) => {
    const rawQuery = Object.fromEntries(ctx.url.searchParams.entries());
    ctx.query = validateWithJoi(schema, rawQuery, errorMessage);
  };
}
