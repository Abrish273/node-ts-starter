import { forbiddenError, unauthorizedError } from '../utils/errors.js';

/**
 * Deny-by-default role-to-permission matrix.
 * Any role or permission not explicitly listed here is denied.
 */
export const ROLE_PERMISSIONS = Object.freeze({
  admin: Object.freeze(['resources:read', 'resources:write']),
  editor: Object.freeze(['resources:read', 'resources:write']),
  viewer: Object.freeze(['resources:read']),
});

/**
 * Resolves the authoritative permissions list for a given role name.
 * Returns an empty array for unknown roles (deny-by-default).
 *
 * @param {string} roleName - Role identifier (e.g. 'admin', 'editor', 'viewer').
 * @returns {readonly string[]} Granted permission strings.
 */
export function getPermissionsForRole(roleName) {
  return ROLE_PERMISSIONS[roleName] ?? [];
}

/**
 * Enforces deny-by-default RBAC for a protected operation.
 * Rejects unauthenticated callers with 401 and unauthorized roles with 403.
 *
 * @param {{ id: string, role: string } | null | undefined} user - Authenticated user context.
 * @param {string} requiredPermission - Permission required by the endpoint (e.g. 'resources:write').
 */
export function authorizePermission(user, requiredPermission) {
  if (!user || !user.role) {
    throw unauthorizedError('Authentication required');
  }

  const granted = getPermissionsForRole(user.role);
  if (!granted.includes(requiredPermission)) {
    throw forbiddenError(`Role '${user.role}' lacks required permission '${requiredPermission}'`);
  }
}
