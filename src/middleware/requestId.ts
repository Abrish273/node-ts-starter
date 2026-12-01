import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;

/**
 * Extracts a safe incoming `x-request-id` header or generates a new UUID v4,
 * attaches it to `context.requestId`, and echoes it on the HTTP response header.
 *
 * @param req - Incoming HTTP request.
 * @param res - Outgoing HTTP response.
 * @returns The resolved request ID for correlation across logs and errors.
 */
export function attachRequestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers['x-request-id'];
  const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
  const requestId =
    typeof candidate === 'string' && SAFE_REQUEST_ID_PATTERN.test(candidate.trim())
      ? candidate.trim()
      : randomUUID();

  res.setHeader('x-request-id', requestId);
  return requestId;
}
