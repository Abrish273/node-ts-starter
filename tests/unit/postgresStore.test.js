import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPostgresStore } from '../../src/repositories/postgresStore.js';

describe('PostgreSQL repository', () => {
  it('queries users joined with roles using parameterized email lookup', async () => {
    const captured = [];
    const mockPool = {
      async query(sql, params) {
        captured.push({ sql, params });
        return {
          rows: [
            {
              id: 'u-1',
              email: 'editor@example.com',
              password_hash: 'salt:hash',
              is_active: true,
              created_at: '2026-12-01T00:00:00.000Z',
              role: 'editor',
            },
          ],
        };
      },
    };

    const store = createPostgresStore(mockPool);
    const user = await store.findUserByEmail('editor@example.com');

    assert.equal(captured.length, 1);
    assert.deepEqual(captured[0].params, ['editor@example.com']);
    assert.match(captured[0].sql, /INNER JOIN roles r ON r\.id = u\.role_id/);
    assert.deepEqual(user, {
      id: 'u-1',
      email: 'editor@example.com',
      passwordHash: 'salt:hash',
      role: 'editor',
      isActive: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('lists and creates resources using parameterized SQL and camelCase mapping', async () => {
    const calls = [];
    const mockPool = {
      async query(sql, params) {
        calls.push({ sql, params });
        return {
          rows: [
            {
              id: 'r-1',
              title: 'DB Resource',
              description: 'From Postgres',
              status: 'active',
              created_by: 'u-1',
              created_at: '2026-12-01T00:00:00.000Z',
              updated_at: '2026-12-01T00:00:00.000Z',
            },
          ],
        };
      },
    };

    const store = createPostgresStore(mockPool);
    const list = await store.listResources({ status: 'active', limit: 10 });
    assert.deepEqual(calls[0].params, ['active', 10]);
    assert.equal(list[0].createdBy, 'u-1');

    const created = await store.createResource({
      title: 'DB Resource',
      description: 'From Postgres',
      status: 'active',
      createdBy: 'u-1',
    });
    assert.deepEqual(calls[1].params, ['DB Resource', 'From Postgres', 'active', 'u-1']);
    assert.equal(created.title, 'DB Resource');
  });

  it('checks database readiness via ping and manages refresh tokens', async () => {
    const calls = [];
    const mockPool = {
      async query(sql, params) {
        calls.push({ sql, params });
        if (sql.includes('SELECT 1')) {
          return { rows: [{ '?column?': 1 }] };
        }
        if (sql.includes('UPDATE refresh_tokens')) {
          return { rowCount: 1, rows: [] };
        }
        return { rows: [] };
      },
    };

    const store = createPostgresStore(mockPool);
    assert.equal(await store.ping(), true);
    assert.equal(await store.revokeRefreshToken('abc123'), true);
    assert.deepEqual(calls[1].params, ['abc123']);
  });
});
