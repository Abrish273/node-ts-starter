import { forbiddenError, unauthorizedError } from '../utils/errors.js';
import type { AuthUser } from '../types/index.js';

/**
 * Role permission map type.
 */
type RolePermissionMap = Readonly<Record<string, readonly string[]>>;

/**
 * Deny-by-default role-to-permission matrix.
 * Any role or permission not explicitly listed here is denied.
 */
export const ROLE_PERMISSIONS: RolePermissionMap = Object.freeze({
  admin: Object.freeze(['resources:read', 'resources:write']),
  editor: Object.freeze(['resources:read', 'resources:write']),
  viewer: Object.freeze(['resources:read']),
});

/**
 * Resolves the authoritative permissions list for a given role name.
 * Returns an empty array for unknown roles (deny-by-default).
 *
 * @param roleName - Role identifier (e.g. 'admin', 'editor', 'viewer').
 * @returns Granted permission strings.
 */
export function getPermissionsForRole(roleName: string): readonly string[] {
  return ROLE_PERMISSIONS[roleName] ?? [];
}

/**
 * Enforces deny-by-default RBAC for a protected operation.
 * Rejects unauthenticated callers with 401 and unauthorized roles with 403.
 *
 * @param user - Authenticated user context.
 * @param requiredPermission - Permission required by the endpoint (e.g. 'resources:write').
 */
export function authorizePermission(
  user: AuthUser | null | undefined,
  requiredPermission: string,
): void {
  if (!user || !user.role) {
    throw unauthorizedError('Authentication required');
  }

  const granted = getPermissionsForRole(user.role);
  if (!granted.includes(requiredPermission)) {
    throw forbiddenError(
      `Role '${user.role}' lacks required permission '${requiredPermission}'`,
    );
  }
}
