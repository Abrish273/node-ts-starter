/**
 * Request context using AsyncLocalStorage
 * Propagates requestId, userId, sessionId across async operations
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  requestId: string;
  userId?: string;
  sessionId?: string;
  ip?: string;
  channel?: string;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

/**
 * Get current request context
 */
export function getContext(): RequestContext | undefined {
  return requestContext.getStore();
}

/**
 * Run function within request context
 */
export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return requestContext.run(context, fn);
}
