import {
  validateCreateResourceInput,
  validateListResourcesQuery,
} from '../validators/schemas.js';

/**
 * Creates HTTP handlers for protected resource routes.
 *
 * @param {{
 *   list: (filters: { status?: string, limit?: number }) => Promise<object[]>,
 *   create: (input: { title: string, description: string, status: string }, actorId: string) => Promise<object>
 * }} resourceService - Resource service.
 * @returns {{
 *   handleList: (ctx: { url: URL }) => Promise<{ statusCode: number, payload: object }>,
 *   handleCreate: (ctx: { body: unknown, user: { id: string } }) => Promise<{ statusCode: number, payload: object }>
 * }} Controller handlers.
 */
export function createResourceController(resourceService) {
  /**
   * Handles `GET /resources` with query parameter validation.
   *
   * @param {{ url: URL }} ctx - Request context containing parsed URL.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response with resource list.
   */
  async function handleList(ctx) {
    const filters = validateListResourcesQuery(ctx.url.searchParams);
    const items = await resourceService.list(filters);
    return {
      statusCode: 200,
      payload: {
        data: items,
        meta: { count: items.length },
      },
    };
  }

  /**
   * Handles `POST /resources` with strict body validation and creator attribution.
   *
   * @param {{ body: unknown, user: { id: string } }} ctx - Request context with body and authenticated user.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 201 response with created resource.
   */
  async function handleCreate(ctx) {
    const input = validateCreateResourceInput(ctx.body);
    const created = await resourceService.create(input, ctx.user.id);
    return {
      statusCode: 201,
      payload: { data: created },
    };
  }

  return { handleList, handleCreate };
}
