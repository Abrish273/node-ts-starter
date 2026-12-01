import type { PostgresStore } from '../repositories/postgresStore.js';
import type { Resource, ResourceFilters } from '../types/index.js';

/**
 * Resource creation input (without createdBy).
 */
export interface CreateResourceInput {
  title: string;
  description: string;
  status: string;
}

/**
 * Resource service interface.
 */
export interface ResourceService {
  list: (filters: ResourceFilters) => Promise<Resource[]>;
  create: (input: CreateResourceInput, actorId: string) => Promise<Resource>;
}

/**
 * Creates the resource service encapsulating business rules for protected resources.
 *
 * @param store - Resource repository.
 * @returns Resource service.
 */
export function createResourceService(store: PostgresStore): ResourceService {
  /**
   * Lists resources matching the validated query filters.
   *
   * @param filters - Optional status and limit filters.
   * @returns List of resource records.
   */
  async function list(filters: ResourceFilters): Promise<Resource[]> {
    return store.listResources(filters);
  }

  /**
   * Creates a new resource attributed to the authenticated actor.
   *
   * @param input - Validated resource fields.
   * @param actorId - Authenticated user ID from JWT `sub` claim.
   * @returns Created resource record.
   */
  async function create(input: CreateResourceInput, actorId: string): Promise<Resource> {
    return store.createResource({
      title: input.title,
      description: input.description,
      status: input.status,
      createdBy: actorId,
    });
  }

  return { list, create };
}
