/**
 * Maps a PostgreSQL `resources` row into the API domain shape.
 *
 * @param {Record<string, any>} row - Raw database row from `resources`.
 * @returns {{
 *   id: string,
 *   title: string,
 *   description: string,
 *   status: string,
 *   createdBy: string,
 *   createdAt: string,
 *   updatedAt: string
 * }} Normalized resource object.
 */
function mapResourceRow(row) {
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
 * @param {Record<string, any>} row - Raw database row.
 * @returns {object} Normalized user record.
 */
function mapUserRow(row) {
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
 * @param {import('pg').Pool} pool - PostgreSQL connection pool.
 * @returns {{
 *   findUserByEmail: (email: string) => Promise<object | null>,
 *   findUserById: (id: string) => Promise<object | null>,
 *   createRefreshToken: (input: { userId: string, tokenHash: string, expiresAt: Date }) => Promise<void>,
 *   findRefreshTokenByHash: (tokenHash: string) => Promise<object | null>,
 *   revokeRefreshToken: (tokenHash: string) => Promise<boolean>,
 *   listResources: (filters?: { status?: string, limit?: number }) => Promise<object[]>,
 *   createResource: (input: { title: string, description: string, status: string, createdBy: string }) => Promise<object>,
 *   ping: () => Promise<boolean>
 * }} PostgreSQL repository instance.
 */
export function createPostgresStore(pool) {
  /**
   * Queries a user and their assigned role from PostgreSQL by normalized email.
   *
   * @param {string} email - Lowercase user email address.
   * @returns {Promise<object | null>} User record with role name or null if not found.
   */
  async function findUserByEmail(email) {
    const sql = `
      SELECT u.id, u.email, u.password_hash, u.is_active, u.created_at, r.name AS role
      FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      WHERE u.email = $1
      LIMIT 1
    `;
    const result = await pool.query(sql, [email]);
    return result.rows.length > 0 ? mapUserRow(result.rows[0]) : null;
  }

  /**
   * Queries a user and their assigned role from PostgreSQL by user UUID.
   *
   * @param {string} id - User UUID.
   * @returns {Promise<object | null>} User record with role name or null if not found.
   */
  async function findUserById(id) {
    const sql = `
      SELECT u.id, u.email, u.password_hash, u.is_active, u.created_at, r.name AS role
      FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
      LIMIT 1
    `;
    const result = await pool.query(sql, [id]);
    return result.rows.length > 0 ? mapUserRow(result.rows[0]) : null;
  }

  /**
   * Stores a hashed refresh token record in PostgreSQL.
   *
   * @param {{ userId: string, tokenHash: string, expiresAt: Date }} input - Token metadata.
   */
  async function createRefreshToken({ userId, tokenHash, expiresAt }) {
    const sql = `
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
      VALUES ($1, $2, $3)
    `;
    await pool.query(sql, [userId, tokenHash, expiresAt.toISOString()]);
  }

  /**
   * Looks up a refresh token record by its SHA-256 hash.
   *
   * @param {string} tokenHash - SHA-256 hex digest of the refresh token.
   * @returns {Promise<object | null>} Token record or null if not found.
   */
  async function findRefreshTokenByHash(tokenHash) {
    const sql = `
      SELECT id, user_id, token_hash, expires_at, revoked_at, created_at
      FROM refresh_tokens
      WHERE token_hash = $1
      LIMIT 1
    `;
    const result = await pool.query(sql, [tokenHash]);
    if (result.rows.length === 0) {
      return null;
    }
    const row = result.rows[0];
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
   * @param {string} tokenHash - SHA-256 hex digest of the refresh token.
   * @returns {Promise<boolean>} True if an active token was revoked.
   */
  async function revokeRefreshToken(tokenHash) {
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
   * @param {{ status?: string, limit?: number }} [filters={}] - Validated query filters.
   * @returns {Promise<object[]>} Matching resource records ordered newest first.
   */
  async function listResources(filters = {}) {
    const { status, limit = 50 } = filters;
    const params = [];
    const whereClauses = [];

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

    const result = await pool.query(sql, params);
    return result.rows.map(mapResourceRow);
  }

  /**
   * Inserts a new protected resource into PostgreSQL and returns the created record.
   *
   * @param {{ title: string, description: string, status: string, createdBy: string }} input - Validated resource fields.
   * @returns {Promise<object>} Newly inserted resource record.
   */
  async function createResource(input) {
    const sql = `
      INSERT INTO resources (title, description, status, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING id, title, description, status, created_by, created_at, updated_at
    `;
    const result = await pool.query(sql, [
      input.title,
      input.description,
      input.status,
      input.createdBy,
    ]);
    return mapResourceRow(result.rows[0]);
  }

  /**
   * Verifies database connectivity for readiness checks.
   *
   * @returns {Promise<boolean>} True if PostgreSQL responds to `SELECT 1`.
   */
  async function ping() {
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
