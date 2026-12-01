import { validationError } from '../utils/errors.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_CREATE_STATUSES = new Set(['draft', 'active']);
const ALLOWED_FILTER_STATUSES = new Set(['draft', 'active', 'archived']);

/**
 * Rejects any unexpected keys on an input object to prevent mass-assignment.
 *
 * @param {Record<string, unknown>} payload - Parsed JSON object.
 * @param {string[]} allowedKeys - Whitelisted property names.
 * @param {Array<{ field: string, message: string }>} errors - Accumulator for validation errors.
 */
function rejectUnknownKeys(payload, allowedKeys, errors) {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) {
      errors.push({ field: key, message: 'Unknown field is not allowed' });
    }
  }
}

/**
 * Ensures the parsed request body is a plain JSON object (not null, array, or primitive).
 *
 * @param {unknown} body - Value parsed from JSON request body.
 * @returns {Record<string, unknown>} Plain object.
 */
function assertPlainObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', [
      { field: 'body', message: 'Expected a JSON object' },
    ]);
  }
  return /** @type {Record<string, unknown>} */ (body);
}

/**
 * Validates and normalizes `POST /auth/login` input.
 *
 * @param {unknown} body - Raw parsed JSON body.
 * @returns {{ email: string, password: string }} Validated login credentials.
 */
export function validateLoginInput(body) {
  const payload = assertPlainObject(body);
  const errors = [];
  rejectUnknownKeys(payload, ['email', 'password'], errors);

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!EMAIL_PATTERN.test(email)) {
    errors.push({ field: 'email', message: 'Must be a valid email address' });
  }

  const password = typeof payload.password === 'string' ? payload.password : '';
  if (password.length < 8 || password.length > 128) {
    errors.push({ field: 'password', message: 'Must be between 8 and 128 characters' });
  }

  if (errors.length > 0) {
    throw validationError('Invalid login payload', errors);
  }

  return { email, password };
}

/**
 * Validates and normalizes `POST /resources` input.
 *
 * @param {unknown} body - Raw parsed JSON body.
 * @returns {{ title: string, description: string, status: 'draft' | 'active' }} Validated resource payload.
 */
export function validateCreateResourceInput(body) {
  const payload = assertPlainObject(body);
  const errors = [];
  rejectUnknownKeys(payload, ['title', 'description', 'status'], errors);

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (title.length < 3 || title.length > 120) {
    errors.push({ field: 'title', message: 'Must be a string between 3 and 120 characters' });
  }

  let description = '';
  if (payload.description !== undefined) {
    if (typeof payload.description !== 'string' || payload.description.length > 1000) {
      errors.push({ field: 'description', message: 'Must be a string of at most 1000 characters' });
    } else {
      description = payload.description.trim();
    }
  }

  let status = 'draft';
  if (payload.status !== undefined) {
    if (typeof payload.status !== 'string' || !ALLOWED_CREATE_STATUSES.has(payload.status)) {
      errors.push({ field: 'status', message: "Must be 'draft' or 'active' on creation" });
    } else {
      status = payload.status;
    }
  }

  if (errors.length > 0) {
    throw validationError('Invalid resource payload', errors);
  }

  return { title, description, status };
}

/**
 * Validates optional query parameters for `GET /resources`.
 *
 * @param {URLSearchParams} searchParams - URL query parameters.
 * @returns {{ status?: string, limit: number }} Validated query filter options.
 */
export function validateListResourcesQuery(searchParams) {
  const errors = [];
  const rawStatus = searchParams.get('status');
  const rawLimit = searchParams.get('limit');

  let status;
  if (rawStatus !== null) {
    if (!ALLOWED_FILTER_STATUSES.has(rawStatus)) {
      errors.push({ field: 'status', message: "Must be 'draft', 'active', or 'archived'" });
    } else {
      status = rawStatus;
    }
  }

  let limit = 50;
  if (rawLimit !== null) {
    const parsed = Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      errors.push({ field: 'limit', message: 'Must be an integer between 1 and 100' });
    } else {
      limit = parsed;
    }
  }

  if (errors.length > 0) {
    throw validationError('Invalid query parameters', errors);
  }

  return { status, limit };
}
