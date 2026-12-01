import { randomUUID } from 'node:crypto';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;

/**
 * Extracts a safe incoming `x-request-id` header or generates a new UUID v4,
 * attaches it to `context.requestId`, and echoes it on the HTTP response header.
 *
 * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
 * @param {import('node:http').ServerResponse} res - Outgoing HTTP response.
 * @returns {string} The resolved request ID for correlation across logs and errors.
 */
export function attachRequestId(req, res) {
  const incoming = req.headers['x-request-id'];
  const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
  const requestId =
    typeof candidate === 'string' && SAFE_REQUEST_ID_PATTERN.test(candidate.trim())
      ? candidate.trim()
      : randomUUID();

  res.setHeader('x-request-id', requestId);
  return requestId;
}
