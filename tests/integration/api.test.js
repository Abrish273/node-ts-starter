import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { beforeEach, describe, it } from 'node:test';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';
import { hashPassword } from '../../src/utils/crypto.js';
import { createLogger } from '../../src/utils/logger.js';

/**
 * Creates a test double implementing the PostgreSQL repository contract
 * so integration tests run deterministically without a live database socket.
 *
 * @returns {{
 *   findUserByEmail: (email: string) => Promise<object | null>,
 *   listResources: (filters?: { status?: string, limit?: number }) => Promise<object[]>,
 *   createResource: (input: { title: string, description: string, status: string, createdBy: string }) => Promise<object>
 * }} Test repository stub.
 */
function createTestStoreStub() {
  const users = [
    {
      id: '00000000-0000-4000-8000-000000000102',
      email: 'editor@example.com',
      passwordHash: hashPassword('EditorPass123!'),
      role: 'editor',
      isActive: true,
    },
    {
      id: '00000000-0000-4000-8000-000000000103',
      email: 'viewer@example.com',
      passwordHash: hashPassword('ViewerPass123!'),
      role: 'viewer',
      isActive: true,
    },
  ];
  const resources = [
    {
      id: '00000000-0000-4000-8000-000000000201',
      title: 'Test Baseline Resource',
      description: 'Fixture record',
      status: 'active',
      createdBy: '00000000-0000-4000-8000-000000000102',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  return {
    async findUserByEmail(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async listResources({ status, limit = 50 } = {}) {
      const items = status ? resources.filter((r) => r.status === status) : resources;
      return items.slice().reverse().slice(0, limit);
    },
    async createResource(input) {
      const now = new Date().toISOString();
      const record = { id: randomUUID(), ...input, createdAt: now, updatedAt: now };
      resources.push(record);
      return record;
    },
  };
}

/**
 * Invokes the HTTP application handler in-process without binding a TCP socket.
 * Simulates Node's IncomingMessage and ServerResponse streams for deterministic tests.
 *
 * @param {ReturnType<typeof createApp>} app - Request handler created by createApp.
 * @param {{
 *   method: string,
 *   url: string,
 *   headers?: Record<string, string>,
 *   body?: string
 * }} options - Simulated HTTP request options.
 * @returns {Promise<{ status: number, headers: Record<string, string>, body: any }>} Parsed response.
 */
async function injectRequest(app, { method, url, headers = {}, body }) {
  const normalizedHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = v;
  }

  const req = Readable.from(body !== undefined ? [Buffer.from(body, 'utf8')] : []);
  req.method = method;
  req.url = url;
  req.headers = normalizedHeaders;

  const responseHeaders = {};
  const chunks = [];

  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader(name, value) {
      responseHeaders[name.toLowerCase()] = String(value);
    },
    getHeader(name) {
      return responseHeaders[name.toLowerCase()];
    },
    end(chunk) {
      this.headersSent = true;
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8'));
      }
    },
  };

  await app(req, res);
  const rawBody = Buffer.concat(chunks).toString('utf8');
  return {
    status: res.statusCode,
    headers: responseHeaders,
    body: rawBody ? JSON.parse(rawBody) : null,
  };
}

describe('Node.js API Starter integration', () => {
  let app;

  beforeEach(() => {
    const config = loadConfig({
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-synthetic-jwt-secret-minimum-32-chars',
      LOG_LEVEL: 'silent',
    });
    const logger = createLogger(config.logLevel);
    app = createApp(config, logger, createTestStoreStub());
  });

  /**
   * Authenticates a test user and returns their Bearer token.
   *
   * @param {string} email - Test user email.
   * @param {string} password - Test user password.
   * @returns {Promise<string>} Signed JWT access token.
   */
  async function loginAs(email, password) {
    const res = await injectRequest(app, {
      method: 'POST',
      url: '/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200);
    return res.body.accessToken;
  }

  it('serves GET /health and generates x-request-id', async () => {
    const res = await injectRequest(app, { method: 'GET', url: '/health' });
    assert.equal(res.status, 200);
    assert.ok(res.headers['x-request-id']);
    assert.equal(res.body.status, 'ok');
  });

  it('echoes valid client x-request-id on success and error responses', async () => {
    const customId = 'req-trace-12345678';
    const res = await injectRequest(app, {
      method: 'GET',
      url: '/resources',
      headers: { 'x-request-id': customId },
    });
    assert.equal(res.status, 401);
    assert.equal(res.headers['x-request-id'], customId);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
    assert.equal(res.body.error.requestId, customId);
  });

  it('allows viewer to read resources but rejects unauthorized writes with 403 FORBIDDEN', async () => {
    const viewerToken = await loginAs('viewer@example.com', 'ViewerPass123!');

    const listRes = await injectRequest(app, {
      method: 'GET',
      url: '/resources',
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data));
    assert.ok(listRes.body.meta.count >= 1);

    const writeRes = await injectRequest(app, {
      method: 'POST',
      url: '/resources',
      headers: {
        Authorization: `Bearer ${viewerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Unauthorized Write Attempt' }),
    });
    assert.equal(writeRes.status, 403);
    assert.equal(writeRes.body.error.code, 'FORBIDDEN');
    assert.ok(writeRes.body.error.requestId);
  });

  it('allows editor to create a protected resource and rejects invalid inputs with 400 VALIDATION_ERROR', async () => {
    const editorToken = await loginAs('editor@example.com', 'EditorPass123!');

    const createRes = await injectRequest(app, {
      method: 'POST',
      url: '/resources',
      headers: {
        Authorization: `Bearer ${editorToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Protected Audit Resource',
        description: 'Created by editor role',
        status: 'active',
      }),
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.title, 'Protected Audit Resource');
    assert.equal(createRes.body.data.status, 'active');
    assert.ok(createRes.body.data.id);

    const malformedRes = await injectRequest(app, {
      method: 'POST',
      url: '/resources',
      headers: {
        Authorization: `Bearer ${editorToken}`,
        'Content-Type': 'application/json',
      },
      body: '{bad-json',
    });
    assert.equal(malformedRes.status, 400);
    assert.equal(malformedRes.body.error.code, 'VALIDATION_ERROR');
    assert.ok(malformedRes.body.error.requestId);

    const invalidFieldRes = await injectRequest(app, {
      method: 'POST',
      url: '/resources',
      headers: {
        Authorization: `Bearer ${editorToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'x', unexpected: true }),
    });
    assert.equal(invalidFieldRes.status, 400);
    assert.equal(invalidFieldRes.body.error.code, 'VALIDATION_ERROR');
    assert.ok(invalidFieldRes.body.error.details.length >= 2);
  });
});
