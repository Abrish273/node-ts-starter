/**
 * Creates the resource service encapsulating business rules for protected resources.
 *
 * @param {{
 *   listResources: (filters?: { status?: string, limit?: number }) => Promise<object[]>,
 *   createResource: (input: { title: string, description: string, status: string, createdBy: string }) => Promise<object>
 * }} store - Resource repository.
 * @returns {{
 *   list: (filters: { status?: string, limit?: number }) => Promise<object[]>,
 *   create: (input: { title: string, description: string, status: string }, actorId: string) => Promise<object>
 * }} Resource service.
 */
export function createResourceService(store) {
  /**
   * Lists resources matching the validated query filters.
   *
   * @param {{ status?: string, limit?: number }} filters - Optional status and limit filters.
   * @returns {Promise<object[]>} List of resource records.
   */
  async function list(filters) {
    return store.listResources(filters);
  }

  /**
   * Creates a new resource attributed to the authenticated actor.
   *
   * @param {{ title: string, description: string, status: string }} input - Validated resource fields.
   * @param {string} actorId - Authenticated user ID from JWT `sub` claim.
   * @returns {Promise<object>} Created resource record.
   */
  async function create(input, actorId) {
    return store.createResource({
      title: input.title,
      description: input.description,
      status: input.status,
      createdBy: actorId,
    });
  }

  return { list, create };
}
