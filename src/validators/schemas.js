import Joi from 'joi';
import { validationError } from '../utils/errors.js';

/** Joi schema for `POST /auth/login` request bodies. */
export const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required(),
  password: Joi.string().min(8).max(128).required(),
})
  .required()
  .unknown(false);

/** Joi schema for `POST /resources` request bodies. */
export const createResourceSchema = Joi.object({
  title: Joi.string().trim().min(3).max(120).required(),
  description: Joi.string().trim().max(1000).default(''),
  status: Joi.string().valid('draft', 'active').default('draft'),
})
  .required()
  .unknown(false);

/** Joi schema for `GET /resources` query parameters. */
export const listResourcesQuerySchema = Joi.object({
  status: Joi.string().valid('draft', 'active', 'archived').optional(),
  limit: Joi.number().integer().min(1).max(100).default(50),
}).unknown(false);

/** Joi schema for `POST /auth/refresh` and `POST /auth/logout` request bodies. */
export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().trim().min(20).max(512).required(),
})
  .required()
  .unknown(false);

/**
 * Validates an input value against a Joi schema with strict defaults
 * (`abortEarly: false`, `allowUnknown: false`) and throws a structured `AppError` on failure.
 *
 * @template T
 * @param {Joi.Schema} schema - Compiled Joi validation schema.
 * @param {unknown} input - Raw untrusted input payload or query object.
 * @param {string} errorMessage - Top-level validation error message.
 * @returns {T} Validated and normalized value.
 */
export function validateWithJoi(schema, input, errorMessage) {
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
