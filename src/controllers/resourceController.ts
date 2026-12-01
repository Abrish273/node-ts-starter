import type { ResourceService } from '../services/resourceService.js';
import type { RequestContext, RouteResult } from '../types/http.js';
import { ResponseHandler, InternalCodes } from '../utils/response.js';

/**
 * Resource controller interface.
 */
export interface ResourceController {
  handleList: (ctx: RequestContext) => Promise<RouteResult>;
  handleCreate: (ctx: RequestContext) => Promise<RouteResult>;
}

/**
 * Creates HTTP handlers for protected resource routes.
 * Expects `ctx.query` and `ctx.body` to be pre-validated by route validation middleware.
 *
 * @param resourceService - Resource service.
 * @returns Controller handlers.
 */
export function createResourceController(resourceService: ResourceService): ResourceController {
  /**
   * Handles `GET /resources` using middleware-validated query filters.
   *
   * @param ctx - Request context.
   * @returns HTTP 200 response with resource list.
   */
  async function handleList(ctx: RequestContext): Promise<RouteResult> {
    const items = await resourceService.list(ctx.query);
    const response = ResponseHandler.ok('Resources retrieved', InternalCodes.RES_LIST_SUCCESS, {
      data: items,
      meta: { count: items.length },
    });
    return { statusCode: response.statusCode, payload: response };
  }

  /**
   * Handles `POST /resources` using middleware-validated body and creator attribution.
   *
   * @param ctx - Request context.
   * @returns HTTP 201 response with created resource.
   */
  async function handleCreate(ctx: RequestContext): Promise<RouteResult> {
    if (!ctx.user) {
      throw new Error('User context is required');
    }
    const created = await resourceService.create(
      ctx.body as { title: string; description: string; status: string },
      ctx.user.userId,
    );
    const response = ResponseHandler.created(
      'Resource created',
      InternalCodes.RES_CREATE_SUCCESS,
      created,
    );
    return { statusCode: response.statusCode, payload: response };
  }

  return { handleList, handleCreate };
}
