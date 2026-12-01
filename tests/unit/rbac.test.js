import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { authorizePermission, getPermissionsForRole } from '../../src/middleware/rbac.js';

describe('deny-by-default RBAC', () => {
  it('grants read and write to admin and editor, and read-only to viewer', () => {
    assert.deepEqual(getPermissionsForRole('admin'), ['resources:read', 'resources:write']);
    assert.deepEqual(getPermissionsForRole('editor'), ['resources:read', 'resources:write']);
    assert.deepEqual(getPermissionsForRole('viewer'), ['resources:read']);
    assert.deepEqual(getPermissionsForRole('unknown-role'), []);
  });

  it('rejects missing user with 401 and unauthorized role with 403', () => {
    assert.throws(
      () => authorizePermission(null, 'resources:read'),
      (err) => err.code === 'UNAUTHORIZED' && err.statusCode === 401
    );

    assert.throws(
      () => authorizePermission({ id: 'u1', role: 'viewer' }, 'resources:write'),
      (err) => err.code === 'FORBIDDEN' && err.statusCode === 403
    );

    assert.doesNotThrow(() =>
      authorizePermission({ id: 'u2', role: 'editor' }, 'resources:write')
    );
  });
});
