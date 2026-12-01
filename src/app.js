import { createAuthController } from './controllers/authController.js';
import { createHealthController } from './controllers/healthController.js';
import { createResourceController } from './controllers/resourceController.js';
import { createDbPool } from './db/pool.js';
import { authenticateRequest } from './middleware/auth.js';
import { sendErrorResponse } from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { authorizePermission } from './middleware/rbac.js';
import { attachRequestId } from './middleware/requestId.js';
import { applySecurityHeaders } from './middleware/securityHeaders.js';
import { createPostgresStore } from './repositories/postgresStore.js';
import { createRouter } from './routes/index.js';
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
 * Creates the main HTTP request handler wiring modular routes, authentication,
 * deny-by-default RBAC, controllers, and central error handling.
 *
 * @param {{
 *   jwtSecret: string,
 *   jwtExpiresInSeconds: number,
 *   bodyLimitBytes: number,
 *   databaseUrl: string,
 *   dbPoolMax: number,
 *   dbIdleTimeoutMs: number,
 *   dbConnectionTimeoutMs: number,
 *   dbStatementTimeoutMs: number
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
  const healthController = createHealthController(store);
  const authController = createAuthController(authService);
  const resourceController = createResourceController(resourceService);
  const router = createRouter({ healthController, authController, resourceController });
  const authRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxAttempts: config.rateLimitMaxAttempts,
  });

  /**
   * Dispatches an incoming HTTP request through the central middleware pipeline.
   *
   * @param {import('node:http').IncomingMessage} req - Incoming HTTP request.
   * @param {import('node:http').ServerResponse} res - Outgoing HTTP response.
   */
  return async function handleRequest(req, res) {
    const startTime = Date.now();
    const requestId = attachRequestId(req, res);
    applySecurityHeaders(req, res, config.corsOrigin);

    try {
      const method = req.method || 'GET';
      if (method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;

      const route = router.matchRoute(method, pathname);
      if (!route) {
        throw notFoundError(`Route ${method} ${pathname} not found`);
      }

      if (route.rateLimited) {
        authRateLimiter.check(req, res);
      }

      let user;
      if (route.auth) {
        user = authenticateRequest(req, config.jwtSecret);
        if (route.permission) {
          authorizePermission(user, route.permission);
        }
      }

      const body = route.parseBody ? await readJsonBody(req, config.bodyLimitBytes) : undefined;
      const ctx = { url, body, user, query: {} };
      if (Array.isArray(route.middlewares)) {
        for (const middleware of route.middlewares) {
          await middleware(ctx);
        }
      }
      const result = await route.handler(ctx);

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
