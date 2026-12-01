/**
 * Creates HTTP handlers for protected resource routes.
 * Expects `ctx.query` and `ctx.body` to be pre-validated by route validation middleware.
 *
 * @param {{
 *   list: (filters: { status?: string, limit?: number }) => Promise<object[]>,
 *   create: (input: { title: string, description: string, status: string }, actorId: string) => Promise<object>
 * }} resourceService - Resource service.
 * @returns {{
 *   handleList: (ctx: { query: { status?: string, limit?: number } }) => Promise<{ statusCode: number, payload: object }>,
 *   handleCreate: (ctx: { body: { title: string, description: string, status: string }, user: { id: string } }) => Promise<{ statusCode: number, payload: object }>
 * }} Controller handlers.
 */
export function createResourceController(resourceService) {
  /**
   * Handles `GET /resources` using middleware-validated query filters.
   *
   * @param {{ query: { status?: string, limit?: number } }} ctx - Request context.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 200 response with resource list.
   */
  async function handleList(ctx) {
    const items = await resourceService.list(ctx.query);
    return {
      statusCode: 200,
      payload: {
        data: items,
        meta: { count: items.length },
      },
    };
  }

  /**
   * Handles `POST /resources` using middleware-validated body and creator attribution.
   *
   * @param {{ body: { title: string, description: string, status: string }, user: { id: string } }} ctx - Request context.
   * @returns {Promise<{ statusCode: number, payload: object }>} HTTP 201 response with created resource.
   */
  async function handleCreate(ctx) {
    const created = await resourceService.create(ctx.body, ctx.user.id);
    return {
      statusCode: 201,
      payload: { data: created },
    };
  }

  return { handleList, handleCreate };
}
