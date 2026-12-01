/**
 * Registers protected resource routes with explicit deny-by-default RBAC permissions.
 *
 * @param {{
 *   handleList: (ctx: { url: URL }) => Promise<object>,
 *   handleCreate: (ctx: { body: unknown, user: { id: string } }) => Promise<object>
 * }} resourceController - Resource controller handlers.
 * @returns {Array<{
 *   method: string,
 *   path: string,
 *   auth: boolean,
 *   permission: string,
 *   parseBody: boolean,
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
      handler: (ctx) => resourceController.handleList(ctx),
    },
    {
      method: 'POST',
      path: '/resources',
      auth: true,
      permission: 'resources:write',
      parseBody: true,
      handler: (ctx) => resourceController.handleCreate(ctx),
    },
  ];
}
