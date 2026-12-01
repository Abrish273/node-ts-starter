import { validateBody, validateQuery } from '../middleware/validate.js';
import { createResourceSchema, listResourcesQuerySchema } from '../validators/schemas.js';
import type { ResourceController } from '../controllers/resourceController.js';
import type { Route } from '../types/http.js';

/**
 * Registers protected resource routes with deny-by-default RBAC and Joi validation middleware.
 *
 * @param resourceController - Resource controller handlers.
 * @returns Route definitions.
 */
export function createResourceRoutes(resourceController: ResourceController): Route[] {
  return [
    {
      method: 'GET',
      pattern: /^\/resources$/,
      auth: true,
      permission: 'resources:read',
      parseBody: false,
      rateLimited: false,
      middlewares: [validateQuery(listResourcesQuerySchema, 'Invalid query parameters')],
      handler: (ctx) => resourceController.handleList(ctx),
    },
    {
      method: 'POST',
      pattern: /^\/resources$/,
      auth: true,
      permission: 'resources:write',
      parseBody: true,
      rateLimited: false,
      middlewares: [validateBody(createResourceSchema, 'Invalid resource payload')],
      handler: (ctx) => resourceController.handleCreate(ctx),
    },
  ];
}
