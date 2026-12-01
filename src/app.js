import { createAuthController } from './controllers/authController.js';
import { handleHealth } from './controllers/healthController.js';
import { createResourceController } from './controllers/resourceController.js';
import { authenticateRequest } from './middleware/auth.js';
import { sendErrorResponse } from './middleware/errorHandler.js';
import { authorizePermission } from './middleware/rbac.js';
import { attachRequestId } from './middleware/requestId.js';
import { createDbPool } from './db/pool.js';
import { createPostgresStore } from './repositories/postgresStore.js';
import { createAuthService } from './services/authService.js';
import { createResourceService } from './services/resourceService.js';
import {
  notFoundError,
  payloadTooLargeError,
  validationError,
} from './utils/errors.js';

/**
 * Reads and parses a JSON request body while enforcing a strict byte size limit
 * and rejecting malformed JSON payloads.
 *
 * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
 * @param {number} limitBytes - Maximum allowed payload size in bytes.
 * @returns {Promise<unknown>} Parsed JSON value.
 */
async function readJsonBody(req, limitBytes) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > limitBytes) {
      throw payloadTooLargeError(limitBytes);
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw validationError('Request body must not be empty', [
      { field: 'body', message: 'Expected a non-empty JSON object' },
    ]);
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw validationError('Malformed JSON payload', [
      { field: 'body', message: 'Request body must be valid JSON' },
    ]);
  }
}

/**
 * Sends a JSON HTTP response with standard content-type and correlation headers.
 *
 * @param {import('node:http').ServerResponse} res - Outgoing HTTP response.
 * @param {number} statusCode - HTTP status code.
 * @param {object} payload - Serializable JSON response body.
 */
function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * Creates the main HTTP request handler wiring middleware, authentication,
 * deny-by-default RBAC, controllers, and central error handling.
 *
 * @param {{
 *   jwtSecret: string,
 *   jwtExpiresInSeconds: number,
 *   bodyLimitBytes: number
 * }} config - Validated application configuration.
 * @param {{
 *   debug: (msg: string, meta?: object) => void,
 *   info: (msg: string, meta?: object) => void,
 *   warn: (msg: string, meta?: object) => void,
 *   error: (msg: string, meta?: object) => void
 * }} logger - Structured logger instance.
 * @param {ReturnType<typeof createPostgresStore>} [store] - Optional repository override for testing.
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>} Request handler.
 */
export function createApp(config, logger, store = createPostgresStore(createDbPool(config))) {
  const authService = createAuthService(store, config);
  const resourceService = createResourceService(store);
  const authController = createAuthController(authService);
  const resourceController = createResourceController(resourceService);

  /**
   * Dispatches an incoming HTTP request through the central middleware pipeline.
   *
   * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
   * @param {import('node:http').ServerResponse} res - Outgoing HTTP response.
   */
  return async function handleRequest(req, res) {
    const startTime = Date.now();
    const requestId = attachRequestId(req, res);

    try {
      const method = req.method || 'GET';
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;

      let result;

      if (method === 'GET' && pathname === '/health') {
        result = await handleHealth();
      } else if (method === 'POST' && pathname === '/auth/login') {
        const body = await readJsonBody(req, config.bodyLimitBytes);
        result = await authController.handleLogin({ body });
      } else if (method === 'GET' && pathname === '/resources') {
        const user = authenticateRequest(req, config.jwtSecret);
        authorizePermission(user, 'resources:read');
        result = await resourceController.handleList({ url });
      } else if (method === 'POST' && pathname === '/resources') {
        const user = authenticateRequest(req, config.jwtSecret);
        authorizePermission(user, 'resources:write');
        const body = await readJsonBody(req, config.bodyLimitBytes);
        result = await resourceController.handleCreate({ body, user });
      } else {
        throw notFoundError(`Route ${method} ${pathname} not found`);
      }

      sendJson(res, result.statusCode, result.payload);
      logger.info('Request completed', {
        requestId,
        method,
        path: pathname,
        statusCode: result.statusCode,
        durationMs: Date.now() - startTime,
      });
    } catch (err) {
      sendErrorResponse(err, res, requestId, logger);
    }
  };
}
