import { randomUUID } from 'node:crypto';
import { hashPassword } from '../utils/crypto.js';

/**
 * Creates an isolated in-memory data store pre-populated with synthetic
 * users, roles, and sample resources for local development and automated tests.
 *
 * @returns {{
 *   findUserByEmail: (email: string) => Promise<object | null>,
 *   listResources: (filters?: { status?: string, limit?: number }) => Promise<object[]>,
 *   createResource: (input: { title: string, description: string, status: string, createdBy: string }) => Promise<object>
 * }} Repository interface compatible with async database adapters.
 */
export function createMemoryStore() {
  const adminId = '00000000-0000-4000-8000-000000000101';
  const editorId = '00000000-0000-4000-8000-000000000102';
  const viewerId = '00000000-0000-4000-8000-000000000103';

  /** @type {Array<{ id: string, email: string, passwordHash: string, role: string, isActive: boolean, createdAt: string }>} */
  const users = [
    {
      id: adminId,
      email: 'admin@example.com',
      passwordHash: hashPassword('AdminPass123!'),
      role: 'admin',
      isActive: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: editorId,
      email: 'editor@example.com',
      passwordHash: hashPassword('EditorPass123!'),
      role: 'editor',
      isActive: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: viewerId,
      email: 'viewer@example.com',
      passwordHash: hashPassword('ViewerPass123!'),
      role: 'viewer',
      isActive: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  /** @type {Array<{ id: string, title: string, description: string, status: string, createdBy: string, createdAt: string, updatedAt: string }>} */
  const resources = [
    {
      id: '00000000-0000-4000-8000-000000000201',
      title: 'Starter Policy Document',
      description: 'Synthetic baseline resource for read verification.',
      status: 'active',
      createdBy: adminId,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  /**
   * Looks up a user record by normalized email address.
   *
   * @param {string} email - Lowercase email address.
   * @returns {Promise<object | null>} Matching user or null.
   */
  async function findUserByEmail(email) {
    return users.find((user) => user.email === email) ?? null;
  }

  /**
   * Lists resources matching optional status and limit filters, newest first.
   *
   * @param {{ status?: string, limit?: number }} [filters={}] - Query filter options.
   * @returns {Promise<object[]>} Matching resource copies.
   */
  async function listResources(filters = {}) {
    const { status, limit = 50 } = filters;
    const filtered = status
      ? resources.filter((item) => item.status === status)
      : resources;

    return filtered
      .slice()
      .reverse()
      .slice(0, limit)
      .map((item) => ({ ...item }));
  }

  /**
   * Persists a new protected resource record in memory.
   *
   * @param {{ title: string, description: string, status: string, createdBy: string }} input - Validated resource fields.
   * @returns {Promise<object>} Newly created resource record.
   */
  async function createResource(input) {
    const now = new Date().toISOString();
    const record = {
      id: randomUUID(),
      title: input.title,
      description: input.description,
      status: input.status,
      createdBy: input.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    resources.push(record);
    return { ...record };
  }

  return {
    findUserByEmail,
    listResources,
    createResource,
  };
}
