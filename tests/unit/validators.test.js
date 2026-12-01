import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  validateCreateResourceInput,
  validateListResourcesQuery,
  validateLoginInput,
} from '../../src/validators/schemas.js';

describe('input validators', () => {
  it('accepts valid login credentials and normalizes email', () => {
    const result = validateLoginInput({
      email: '  Editor@Example.com ',
      password: 'EditorPass123!',
    });
    assert.deepEqual(result, {
      email: 'editor@example.com',
      password: 'EditorPass123!',
    });
  });

  it('rejects unknown fields on login and resource payloads', () => {
    assert.throws(
      () =>
        validateLoginInput({
          email: 'editor@example.com',
          password: 'EditorPass123!',
          role: 'admin',
        }),
      (err) => err.code === 'VALIDATION_ERROR' && err.statusCode === 400
    );

    assert.throws(
      () =>
        validateCreateResourceInput({
          title: 'Valid Title',
          createdBy: 'spoofed-id',
        }),
      (err) => err.code === 'VALIDATION_ERROR' && err.statusCode === 400
    );
  });

  it('validates resource creation and query parameters', () => {
    const created = validateCreateResourceInput({
      title: '  API Gateway Policy  ',
      description: 'Rate limit rules',
      status: 'active',
    });
    assert.deepEqual(created, {
      title: 'API Gateway Policy',
      description: 'Rate limit rules',
      status: 'active',
    });

    assert.throws(
      () => validateCreateResourceInput({ title: 'ab' }),
      (err) => err.code === 'VALIDATION_ERROR'
    );

    const query = validateListResourcesQuery(new URLSearchParams('status=active&limit=10'));
    assert.deepEqual(query, { status: 'active', limit: 10 });

    assert.throws(
      () => validateListResourcesQuery(new URLSearchParams('limit=500')),
      (err) => err.code === 'VALIDATION_ERROR'
    );
  });
});
