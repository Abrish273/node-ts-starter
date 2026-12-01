import type pg from 'pg';

import type {
  CreateRefreshTokenInput,
  CreateResourceInput,
  RefreshToken,
  Resource,
  ResourceFilters,
  User,
} from '../types/index.js';

/**
 * Database row type for resources table.
 */
interface ResourceRow {
  id: string;
  title: string;
  description: string;
  status: string;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

/**
 * Database row type for users + roles join.
 */
interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: string;
  is_active: boolean;
  created_at: Date;
}

/**
 * Database row type for refresh_tokens table.
 */
interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
}

/**
 * PostgreSQL repository interface.
 */
export interface PostgresStore {
  findUserByEmail: (email: string) => Promise<User | null>;
  findUserById: (id: string) => Promise<User | null>;
  createRefreshToken: (input: CreateRefreshTokenInput) => Promise<void>;
  findRefreshTokenByHash: (tokenHash: string) => Promise<RefreshToken | null>;
  revokeRefreshToken: (tokenHash: string) => Promise<boolean>;
  listResources: (filters?: ResourceFilters) => Promise<Resource[]>;
  createResource: (input: CreateResourceInput) => Promise<Resource>;
  ping: () => Promise<boolean>;
}

/**
 * Maps a PostgreSQL `resources` row into the API domain shape.
 *
 * @param row - Raw database row from `resources`.
 * @returns Normalized resource object.
 */
function mapResourceRow(row: ResourceRow): Resource {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Maps a joined `users` + `roles` PostgreSQL row into the domain user object.
 *
 * @param row - Raw database row.
 * @returns Normalized user record.
 */
function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    isActive: row.is_active,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/**
 * Creates a PostgreSQL-backed repository for users, roles, refresh tokens, and resources.
 * All queries are parameterized to prevent SQL injection.
 *
 * @param pool - PostgreSQL connection pool.
 * @returns PostgreSQL repository instance.
 */
export function createPostgresStore(pool: pg.Pool): PostgresStore {
  /**
   * Queries a user and their assigned role from PostgreSQL by normalized email.
   *
   * @param email - Lowercase user email address.
   * @returns User record with role name or null if not found.
   */
  async function findUserByEmail(email: string): Promise<User | null> {
    const sql = `
      SELECT u.id, u.email, u.password_hash, u.is_active, u.created_at, r.name AS role
      FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      WHERE u.email = $1
      LIMIT 1
    `;
    const result = await pool.query<UserRow>(sql, [email]);
    const row = result.rows[0];
    return row ? mapUserRow(row) : null;
  }

  /**
   * Queries a user and their assigned role from PostgreSQL by user UUID.
   *
   * @param id - User UUID.
   * @returns User record with role name or null if not found.
   */
  async function findUserById(id: string): Promise<User | null> {
    const sql = `
      SELECT u.id, u.email, u.password_hash, u.is_active, u.created_at, r.name AS role
      FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
      LIMIT 1
    `;
    const result = await pool.query<UserRow>(sql, [id]);
    const row = result.rows[0];
    return row ? mapUserRow(row) : null;
  }

  /**
   * Stores a hashed refresh token record in PostgreSQL.
   *
   * @param input - Token metadata.
   */
  async function createRefreshToken(input: CreateRefreshTokenInput): Promise<void> {
    const sql = `
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
      VALUES ($1, $2, $3)
    `;
    await pool.query(sql, [input.userId, input.tokenHash, input.expiresAt.toISOString()]);
  }

  /**
   * Looks up a refresh token record by its SHA-256 hash.
   *
   * @param tokenHash - SHA-256 hex digest of the refresh token.
   * @returns Token record or null if not found.
   */
  async function findRefreshTokenByHash(tokenHash: string): Promise<RefreshToken | null> {
    const sql = `
      SELECT id, user_id, token_hash, expires_at, revoked_at, created_at
      FROM refresh_tokens
      WHERE token_hash = $1
      LIMIT 1
    `;
    const result = await pool.query<RefreshTokenRow>(sql, [tokenHash]);
    const row = result.rows[0];
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      userId: row.user_id,
      tokenHash: row.token_hash,
      expiresAt: new Date(row.expires_at),
      revokedAt: row.revoked_at ? new Date(row.revoked_at) : null,
    };
  }

  /**
   * Marks a refresh token as revoked if it has not already been revoked.
   *
   * @param tokenHash - SHA-256 hex digest of the refresh token.
   * @returns True if an active token was revoked.
   */
  async function revokeRefreshToken(tokenHash: string): Promise<boolean> {
    const sql = `
      UPDATE refresh_tokens
      SET revoked_at = NOW()
      WHERE token_hash = $1 AND revoked_at IS NULL
    `;
    const result = await pool.query(sql, [tokenHash]);
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Queries protected resources from PostgreSQL with optional status filter and limit.
   *
   * @param filters - Validated query filters.
   * @returns Matching resource records ordered newest first.
   */
  async function listResources(filters: ResourceFilters = {}): Promise<Resource[]> {
    const { status, limit = 50 } = filters;
    const params: (string | number)[] = [];
    const whereClauses: string[] = [];

    if (status) {
      params.push(status);
      whereClauses.push(`status = $${params.length}`);
    }

    params.push(limit);
    const limitParam = `$${params.length}`;
    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const sql = `
      SELECT id, title, description, status, created_by, created_at, updated_at
      FROM resources
      ${whereSql}
      ORDER BY created_at DESC
      LIMIT ${limitParam}
    `;

    const result = await pool.query<ResourceRow>(sql, params);
    return result.rows.map(mapResourceRow);
  }

  /**
   * Inserts a new protected resource into PostgreSQL and returns the created record.
   *
   * @param input - Validated resource fields.
   * @returns Newly inserted resource record.
   */
  async function createResource(input: CreateResourceInput): Promise<Resource> {
    const sql = `
      INSERT INTO resources (title, description, status, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING id, title, description, status, created_by, created_at, updated_at
    `;
    const result = await pool.query<ResourceRow>(sql, [
      input.title,
      input.description,
      input.status,
      input.createdBy,
    ]);
    const row = result.rows[0];
    if (!row) {
      throw new Error('Failed to create resource');
    }
    return mapResourceRow(row);
  }

  /**
   * Verifies database connectivity for readiness checks.
   *
   * @returns True if PostgreSQL responds to `SELECT 1`.
   */
  async function ping(): Promise<boolean> {
    await pool.query('SELECT 1');
    return true;
  }

  return {
    findUserByEmail,
    findUserById,
    createRefreshToken,
    findRefreshTokenByHash,
    revokeRefreshToken,
    listResources,
    createResource,
    ping,
  };
}
