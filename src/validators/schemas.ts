import Joi from 'joi';

import { validationError } from '../utils/errors.js';
import type { LoginCredentials, RefreshTokenRequest } from '../types/index.js';

/** Joi schema for `POST /auth/login` request bodies. */
export const loginSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } })
    .required(),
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
 * @param schema - Compiled Joi validation schema.
 * @param input - Raw untrusted input payload or query object.
 * @param errorMessage - Top-level validation error message.
 * @returns Validated and normalized value.
 */
export function validateWithJoi<T>(schema: Joi.Schema, input: unknown, errorMessage: string): T {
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

  return value as T;
}

// Type-safe validation functions
export function validateLoginCredentials(input: unknown): LoginCredentials {
  return validateWithJoi<LoginCredentials>(loginSchema, input, 'Invalid login credentials');
}

export function validateRefreshTokenRequest(input: unknown): RefreshTokenRequest {
  return validateWithJoi<RefreshTokenRequest>(
    refreshTokenSchema,
    input,
    'Invalid refresh token request',
  );
}
