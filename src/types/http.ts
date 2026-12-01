import type { IncomingMessage, ServerResponse } from 'node:http';

import type { AuthUser } from './index.js';

/**
 * Extended request context for route handlers.
 */
export interface RequestContext {
  url: URL;
  body?: unknown;
  user?: AuthUser;
  query: Record<string, unknown>;
}

/**
 * Result returned by route handlers.
 */
export interface RouteResult {
  statusCode: number;
  payload: unknown;
}

/**
 * Route handler function type.
 */
export type RouteHandler = (ctx: RequestContext) => Promise<RouteResult>;

/**
 * Middleware function type.
 */
export type Middleware = (ctx: RequestContext) => Promise<void> | void;

/**
 * Rate limiter bucket entry.
 */
export interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Rate limiter interface.
 */
export interface RateLimiter {
  check: (req: IncomingMessage, res: ServerResponse) => void;
}

/**
 * Route definition.
 */
export interface Route {
  method: string;
  pattern: RegExp;
  handler: RouteHandler;
  auth: boolean;
  permission?: string;
  parseBody: boolean;
  rateLimited: boolean;
  middlewares?: Middleware[];
}
