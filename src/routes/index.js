import { createAuthRoutes } from './authRoutes.js';
import { createHealthRoutes } from './healthRoutes.js';
import { createResourceRoutes } from './resourceRoutes.js';

/**
 * Composes all modular route tables into a single lookup map keyed by `METHOD /path`.
 *
 * @param {{
 *   healthController: ReturnType<import('../controllers/healthController.js').createHealthController>,
 *   authController: ReturnType<import('../controllers/authController.js').createAuthController>,
 *   resourceController: ReturnType<import('../controllers/resourceController.js').createResourceController>
 * }} controllers - Instantiated route controllers.
 * @returns {{ matchRoute: (method: string, pathname: string) => object | null }} Route matcher.
 */
export function createRouter({ healthController, authController, resourceController }) {
  const routes = [
    ...createHealthRoutes(healthController),
    ...createAuthRoutes(authController),
    ...createResourceRoutes(resourceController),
  ];

  const routeMap = new Map();
  for (const route of routes) {
    routeMap.set(`${route.method} ${route.path}`, route);
  }

  /**
   * Finds a registered route definition matching the HTTP method and URL pathname.
   *
   * @param {string} method - HTTP method (e.g. 'GET', 'POST').
   * @param {string} pathname - Normalized URL pathname (e.g. '/resources').
   * @returns {object | null} Matched route definition or null if not found.
   */
  function matchRoute(method, pathname) {
    return routeMap.get(`${method} ${pathname}`) ?? null;
  }

  return { matchRoute };
}
