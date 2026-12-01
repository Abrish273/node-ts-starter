import { loadConfig } from '../src/config/env.js';
import { createDbPool } from '../src/db/pool.js';
import { hashPassword } from '../src/utils/crypto.js';

/**
 * Seeds local PostgreSQL with synthetic roles, users (hashed with scrypt),
 * and an initial sample resource so the API can be exercised against a live database.
 */
async function seedDatabase(): Promise<void> {
  const config = loadConfig(process.env);
  const pool = createDbPool(config);

  try {
    await pool.query(`
      INSERT INTO roles (id, name, permissions)
      VALUES
        ('00000000-0000-4000-8000-000000000001', 'admin', ARRAY['resources:read', 'resources:write']),
        ('00000000-0000-4000-8000-000000000002', 'editor', ARRAY['resources:read', 'resources:write']),
        ('00000000-0000-4000-8000-000000000003', 'viewer', ARRAY['resources:read'])
      ON CONFLICT (name) DO NOTHING;
    `);

    const seedUsers = [
      {
        id: '00000000-0000-4000-8000-000000000101',
        email: 'admin@example.com',
        passwordHash: hashPassword('AdminPass123!'),
        roleName: 'admin',
      },
      {
        id: '00000000-0000-4000-8000-000000000102',
        email: 'editor@example.com',
        passwordHash: hashPassword('EditorPass123!'),
        roleName: 'editor',
      },
      {
        id: '00000000-0000-4000-8000-000000000103',
        email: 'viewer@example.com',
        passwordHash: hashPassword('ViewerPass123!'),
        roleName: 'viewer',
      },
    ];

    for (const user of seedUsers) {
      await pool.query(
        `
        INSERT INTO users (id, email, password_hash, role_id, is_active)
        SELECT $1, $2, $3, r.id, TRUE
        FROM roles r
        WHERE r.name = $4
        ON CONFLICT (email) DO NOTHING;
        `,
        [user.id, user.email, user.passwordHash, user.roleName],
      );
    }

    await pool.query(`
      INSERT INTO resources (id, title, description, status, created_by)
      VALUES (
        '00000000-0000-4000-8000-000000000201',
        'Starter Policy Document',
        'Seeded PostgreSQL baseline resource.',
        'active',
        '00000000-0000-4000-8000-000000000101'
      )
      ON CONFLICT (id) DO NOTHING;
    `);

    process.stdout.write('PostgreSQL seed completed successfully.\n');
  } finally {
    await pool.end();
  }
}

seedDatabase().catch((err) => {
  const errorMessage = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Seed failed: ${errorMessage}\n`);
  process.exit(1);
});
