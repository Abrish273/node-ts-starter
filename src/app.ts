import type { IncomingMessage, ServerResponse } from 'node:http';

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
  type ValidationDetail,
} from './utils/errors.js';
import type { AppConfig } from './config/env.js';
import type { PostgresStore } from './repositories/postgresStore.js';
import type { RequestContext } from './types/http.js';
import { logger } from './logger/logger.js';
import { requestContext, type RequestContext as LogContext } from './logger/context.js';

/**
 * Reads and parses JSON request body with size limit enforcement.
 *
 * @param req - Incoming HTTP request.
 * @param limitBytes - Maximum allowed body size.
 * @returns Parsed JSON object.
 */
async function readJsonBody(req: IncomingMessage, limitBytes: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += (chunk as Buffer).length;
    if (totalBytes > limitBytes) {
      throw payloadTooLargeError(limitBytes);
    }
    chunks.push(chunk as Buffer);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw validationError('Request body must not be empty', [
      { field: 'body', message: 'Expected a non-empty JSON object' },
    ] as ValidationDetail[]);
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw validationError('Malformed JSON payload', [
      { field: 'body', message: 'Request body must be valid JSON' },
    ] as ValidationDetail[]);
  }
}

/**
 * Sends JSON response with proper headers.
 *
 * @param res - Server response object.
 * @param statusCode - HTTP status code.
 * @param payload - Response payload.
 */
function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * Creates the HTTP application request handler with all middleware and routing.
 * Implements Harbor guide patterns: request context, event-based logging
 *
 * @param config - Application configuration.
 * @param store - PostgreSQL repository (optional, creates default if not provided).
 * @returns HTTP request handler function.
 */
export function createApp(
  config: AppConfig,
  store: PostgresStore = createPostgresStore(createDbPool(config)),
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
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

  return async function handleRequest(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const startTime = Date.now();
    const requestId = attachRequestId(req, res);
    applySecurityHeaders(req, res, config.corsOrigin);

    // Setup request context for logging (Harbor guide pattern)
    const logContext: LogContext = {
      requestId,
      ip: req.socket?.remoteAddress,
      channel: 'api',
    };

    // Run request within context so all logs have requestId, userId, etc.
    await requestContext.run(logContext, async () => {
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

          // Add user to log context
          if (user) {
            logContext.userId = user.userId;
          }

          if (route.permission) {
            authorizePermission(user, route.permission);
          }
        }

        const body = route.parseBody
          ? await readJsonBody(req, config.bodyLimitBytes)
          : undefined;
        const ctx: RequestContext = { url, body, user, query: {} };

        if (Array.isArray(route.middlewares)) {
          for (const middleware of route.middlewares) {
            await middleware(ctx);
          }
        }

        const result = await route.handler(ctx);

        sendJson(res, result.statusCode, result.payload);

        // Event-based logging (Harbor guide: event: "area.action.result")
        logger.info(
          {
            event: 'http.request.completed',
            method,
            path: pathname,
            statusCode: result.statusCode,
            durationMs: Date.now() - startTime,
          },
          `${method} ${pathname} ${result.statusCode}`,
        );
      } catch (err) {
        sendErrorResponse(err, res, requestId, logger);
      }
    });
  };
}
