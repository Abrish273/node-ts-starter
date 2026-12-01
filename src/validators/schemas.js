import Joi from 'joi';
import { validationError } from '../utils/errors.js';

const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required(),
  password: Joi.string().min(8).max(128).required(),
})
  .required()
  .unknown(false);

const createResourceSchema = Joi.object({
  title: Joi.string().trim().min(3).max(120).required(),
  description: Joi.string().trim().max(1000).default(''),
  status: Joi.string().valid('draft', 'active').default('draft'),
})
  .required()
  .unknown(false);

const listResourcesQuerySchema = Joi.object({
  status: Joi.string().valid('draft', 'active', 'archived').optional(),
  limit: Joi.number().integer().min(1).max(100).default(50),
}).unknown(false);

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().trim().min(20).max(512).required(),
})
  .required()
  .unknown(false);

/**
 * Validates an arbitrary input object against a Joi schema with strict defaults
 * (`abortEarly: false`, `unknown: false`) and maps Joi details into `AppError`.
 *
 * @template T
 * @param {Joi.Schema} schema - Compiled Joi validation schema.
 * @param {unknown} input - Raw untrusted input payload or query object.
 * @param {string} errorMessage - Top-level validation error message.
 * @returns {T} Validated and normalized value.
 */
function validateWithJoi(schema, input, errorMessage) {
  const { error, value } = schema.validate(input, {
    abortEarly: false,
    allowUnknown: false,
    stripUnknown: false,
    convert: true,
  });

  if (error) {
    const details = error.details.map((item) => ({
      field: item.path.length > 0 ? item.path.join('.') : 'body',
      message: item.message.replaceAll('"', ''),
    }));
    throw validationError(errorMessage, details);
  }

  return value;
}

/**
 * Validates and normalizes `POST /auth/login` input using Joi.
 *
 * @param {unknown} body - Raw parsed JSON body.
 * @returns {{ email: string, password: string }} Validated login credentials.
 */
export function validateLoginInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', [
      { field: 'body', message: 'Expected a JSON object' },
    ]);
  }
  return validateWithJoi(loginSchema, body, 'Invalid login payload');
}

/**
 * Validates and normalizes `POST /resources` input using Joi.
 *
 * @param {unknown} body - Raw parsed JSON body.
 * @returns {{ title: string, description: string, status: 'draft' | 'active' }} Validated resource payload.
 */
export function validateCreateResourceInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', [
      { field: 'body', message: 'Expected a JSON object' },
    ]);
  }
  return validateWithJoi(createResourceSchema, body, 'Invalid resource payload');
}

/**
 * Validates optional query parameters for `GET /resources` using Joi.
 *
 * @param {URLSearchParams} searchParams - URL query parameters.
 * @returns {{ status?: string, limit: number }} Validated query filter options.
 */
export function validateListResourcesQuery(searchParams) {
  const rawQuery = Object.fromEntries(searchParams.entries());
  return validateWithJoi(listResourcesQuerySchema, rawQuery, 'Invalid query parameters');
}

/**
 * Validates `POST /auth/refresh` and `POST /auth/logout` request bodies using Joi.
 *
 * @param {unknown} body - Raw parsed JSON body.
 * @returns {{ refreshToken: string }} Validated refresh token payload.
 */
export function validateRefreshTokenInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', [
      { field: 'body', message: 'Expected a JSON object' },
    ]);
  }
  return validateWithJoi(refreshTokenSchema, body, 'Invalid refresh token payload');
}
