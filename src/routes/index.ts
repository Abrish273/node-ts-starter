import { createAuthRoutes } from './authRoutes.js';
import { createHealthRoutes } from './healthRoutes.js';
import { createResourceRoutes } from './resourceRoutes.js';
import type { HealthController } from '../controllers/healthController.js';
import type { AuthController } from '../controllers/authController.js';
import type { ResourceController } from '../controllers/resourceController.js';
import type { Route } from '../types/http.js';

/**
 * Router interface.
 */
export interface Router {
  matchRoute: (method: string, pathname: string) => Route | null;
}

/**
 * Controller dependencies for router.
 */
export interface RouterControllers {
  healthController: HealthController;
  authController: AuthController;
  resourceController: ResourceController;
}

/**
 * Composes all modular route tables into a single lookup with pattern matching.
 *
 * @param controllers - Instantiated route controllers.
 * @returns Route matcher.
 */
export function createRouter(controllers: RouterControllers): Router {
  const { healthController, authController, resourceController } = controllers;

  const routes: Route[] = [
    ...createHealthRoutes(healthController),
    ...createAuthRoutes(authController),
    ...createResourceRoutes(resourceController),
  ];

  /**
   * Finds a registered route definition matching the HTTP method and URL pathname.
   *
   * @param method - HTTP method (e.g. 'GET', 'POST').
   * @param pathname - Normalized URL pathname (e.g. '/resources').
   * @returns Matched route definition or null if not found.
   */
  function matchRoute(method: string, pathname: string): Route | null {
    for (const route of routes) {
      if (route.method === method && route.pattern.test(pathname)) {
        return route;
      }
    }
    return null;
  }

  return { matchRoute };
}
