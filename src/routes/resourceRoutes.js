import { validateBody, validateQuery } from '../middleware/validate.js';
import { createResourceSchema, listResourcesQuerySchema } from '../validators/schemas.js';

/**
 * Registers protected resource routes with deny-by-default RBAC and Joi validation middleware.
 *
 * @param {{
 *   handleList: (ctx: { query: any }) => Promise<object>,
 *   handleCreate: (ctx: { body: any, user: { id: string } }) => Promise<object>
 * }} resourceController - Resource controller handlers.
 * @returns {Array<{
 *   method: string,
 *   path: string,
 *   auth: boolean,
 *   permission: string,
 *   parseBody: boolean,
 *   middlewares: Array<(ctx: any) => void | Promise<void>>,
 *   handler: (ctx: any) => Promise<object>
 * }>} Route definitions.
 */
export function createResourceRoutes(resourceController) {
  return [
    {
      method: 'GET',
      path: '/resources',
      auth: true,
      permission: 'resources:read',
      parseBody: false,
      middlewares: [validateQuery(listResourcesQuerySchema, 'Invalid query parameters')],
      handler: (ctx) => resourceController.handleList(ctx),
    },
    {
      method: 'POST',
      path: '/resources',
      auth: true,
      permission: 'resources:write',
      parseBody: true,
      middlewares: [validateBody(createResourceSchema, 'Invalid resource payload')],
      handler: (ctx) => resourceController.handleCreate(ctx),
    },
  ];
}
