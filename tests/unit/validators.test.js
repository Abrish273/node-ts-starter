import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateBody, validateQuery } from '../../src/middleware/validate.js';
import {
  createResourceSchema,
  listResourcesQuerySchema,
  loginSchema,
} from '../../src/validators/schemas.js';

describe('Joi validation middleware', () => {
  it('validates and normalizes login body via validateBody middleware', () => {
    const middleware = validateBody(loginSchema, 'Invalid login payload');
    const ctx = {
      body: {
        email: '  Editor@Example.com ',
        password: 'EditorPass123!',
      },
    };

    middleware(ctx);
    assert.deepEqual(ctx.body, {
      email: 'editor@example.com',
      password: 'EditorPass123!',
    });
  });

  it('rejects unknown fields on login and resource payloads', () => {
    const loginMiddleware = validateBody(loginSchema, 'Invalid login payload');
    assert.throws(
      () =>
        loginMiddleware({
          body: {
            email: 'editor@example.com',
            password: 'EditorPass123!',
            role: 'admin',
          },
        }),
      (err) => err.code === 'VALIDATION_ERROR' && err.statusCode === 400
    );

    const resourceMiddleware = validateBody(createResourceSchema, 'Invalid resource payload');
    assert.throws(
      () =>
        resourceMiddleware({
          body: {
            title: 'Valid Title',
            createdBy: 'spoofed-id',
          },
        }),
      (err) => err.code === 'VALIDATION_ERROR' && err.statusCode === 400
    );
  });

  it('validates resource creation body and query parameters via middleware', () => {
    const bodyMiddleware = validateBody(createResourceSchema, 'Invalid resource payload');
    const bodyCtx = {
      body: {
        title: '  API Gateway Policy  ',
        description: 'Rate limit rules',
        status: 'active',
      },
    };
    bodyMiddleware(bodyCtx);
    assert.deepEqual(bodyCtx.body, {
      title: 'API Gateway Policy',
      description: 'Rate limit rules',
      status: 'active',
    });

    assert.throws(
      () => bodyMiddleware({ body: { title: 'ab' } }),
      (err) => err.code === 'VALIDATION_ERROR'
    );

    const queryMiddleware = validateQuery(listResourcesQuerySchema, 'Invalid query parameters');
    const queryCtx = { url: new URL('http://localhost/resources?status=active&limit=10'), query: {} };
    queryMiddleware(queryCtx);
    assert.deepEqual(queryCtx.query, { status: 'active', limit: 10 });

    assert.throws(
      () => queryMiddleware({ url: new URL('http://localhost/resources?limit=500'), query: {} }),
      (err) => err.code === 'VALIDATION_ERROR'
    );
  });
});
