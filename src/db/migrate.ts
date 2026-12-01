import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';

import { loadConfig } from '../config/env.js';
import { createDbPool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Ensures the `schema_migrations` tracking table exists in PostgreSQL.
 *
 * @param pool - PostgreSQL connection pool.
 */
async function ensureMigrationsTable(pool: pg.Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

/**
 * Applies all pending `.sql` migrations in lexical order inside individual transactions.
 *
 * @param pool - PostgreSQL connection pool.
 * @returns List of newly applied migration filenames.
 */
export async function runMigrations(pool: pg.Pool): Promise<string[]> {
  await ensureMigrationsTable(pool);

  const appliedResult = await pool.query<{ version: string }>(
    'SELECT version FROM schema_migrations',
  );
  const appliedVersions = new Set(appliedResult.rows.map((row) => row.version));

  const files = (await readdir(MIGRATIONS_DIR))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (appliedVersions.has(file)) {
      continue;
    }

    const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
      await client.query('COMMIT');
      newlyApplied.push(file);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  return newlyApplied;
}

// Execute migrations if this file is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig(process.env);
  const pool = createDbPool(config);

  runMigrations(pool)
    .then((applied) => {
      if (applied.length === 0) {
        process.stdout.write('No pending migrations.\n');
      } else {
        process.stdout.write(`Applied migrations: ${applied.join(', ')}\n`);
      }
    })
    .catch((err) => {
      const errorMessage = err instanceof Error ? err.message : String(err);
      process.stderr.write(`Migration failed: ${errorMessage}\n`);
      process.exitCode = 1;
    })
    .finally(() => void pool.end());
}
