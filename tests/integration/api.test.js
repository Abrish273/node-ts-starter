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
 * @param {{ dbUp?: boolean }} [options={}] - Optional simulated DB health state.
 * @returns {object} Test repository stub.
 */
function createTestStoreStub({ dbUp = true } = {}) {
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
  const refreshTokens = new Map();

  return {
    async ping() {
      if (!dbUp) {
        throw new Error('ECONNREFUSED');
      }
      return true;
    },
    async findUserByEmail(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async findUserById(id) {
      return users.find((u) => u.id === id) ?? null;
    },
    async createRefreshToken({ userId, tokenHash, expiresAt }) {
      refreshTokens.set(tokenHash, {
        id: randomUUID(),
        userId,
        tokenHash,
        expiresAt,
        revokedAt: null,
      });
    },
    async findRefreshTokenByHash(tokenHash) {
      return refreshTokens.get(tokenHash) ?? null;
    },
    async revokeRefreshToken(tokenHash) {
      const record = refreshTokens.get(tokenHash);
      if (!record || record.revokedAt !== null) {
        return false;
      }
      record.revokedAt = new Date();
      return true;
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
  req.socket = { remoteAddress: '127.0.0.1' };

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
  let config;
  let logger;

  beforeEach(() => {
    config = loadConfig({
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-synthetic-jwt-secret-minimum-32-chars',
      LOG_LEVEL: 'silent',
      RATE_LIMIT_MAX_ATTEMPTS: '5',
    });
    logger = createLogger(config.logLevel);
    app = createApp(config, createTestStoreStub({ dbUp: true }));
  });

  /**
   * Authenticates a test user and returns both access and refresh tokens.
   *
   * @param {string} email - Test user email.
   * @param {string} password - Test user password.
   * @returns {Promise<{ accessToken: string, refreshToken: string }>} Token pair.
   */
  async function loginAs(email, password) {
    const res = await injectRequest(app, {
      method: 'POST',
      url: '/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200);
    return {
      accessToken: res.body.data.accessToken,
      refreshToken: res.body.data.refreshToken,
    };
  }

  it('serves GET /health with database up status and security headers', async () => {
    const res = await injectRequest(app, { method: 'GET', url: '/health' });
    assert.equal(res.status, 200);
    assert.ok(res.headers['x-request-id']);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database.status, 'up');
  });

  it('returns 503 degraded on GET /health when PostgreSQL is unreachable', async () => {
    const downApp = createApp(config, createTestStoreStub({ dbUp: false }));
    const res = await injectRequest(downApp, { method: 'GET', url: '/health' });
    assert.equal(res.status, 503);
    assert.equal(res.body.data.status, 'degraded');
    assert.equal(res.body.data.database.status, 'down');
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
    assert.equal(res.body.code, 'UNAUTHORIZED');
    assert.equal(res.body.requestId, customId);
  });

  it('allows viewer to read resources but rejects unauthorized writes with 403 FORBIDDEN', async () => {
    const { accessToken: viewerToken } = await loginAs('viewer@example.com', 'ViewerPass123!');

    const listRes = await injectRequest(app, {
      method: 'GET',
      url: '/resources',
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data.data));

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
    assert.equal(writeRes.body.code, 'FORBIDDEN');
  });

  it('allows editor to create a protected resource and rejects invalid inputs with 400 VALIDATION_ERROR', async () => {
    const { accessToken: editorToken } = await loginAs('editor@example.com', 'EditorPass123!');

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
    assert.equal(invalidFieldRes.body.code, 'BAD_REQUEST');
  });

  it('rotates refresh tokens on /auth/refresh and revokes on /auth/logout', async () => {
    const { refreshToken } = await loginAs('editor@example.com', 'EditorPass123!');

    const refreshRes = await injectRequest(app, {
      method: 'POST',
      url: '/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.accessToken);
    assert.ok(refreshRes.body.data.refreshToken);
    assert.notEqual(refreshRes.body.data.refreshToken, refreshToken);

    // Reusing the rotated (already revoked) refresh token must fail
    const replayRes = await injectRequest(app, {
      method: 'POST',
      url: '/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    assert.equal(replayRes.status, 401);

    // Logout revokes the new refresh token
    const logoutRes = await injectRequest(app, {
      method: 'POST',
      url: '/auth/logout',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshRes.body.data.refreshToken }),
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.body.data.revoked, true);

    const postLogoutRefresh = await injectRequest(app, {
      method: 'POST',
      url: '/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshRes.body.data.refreshToken }),
    });
    assert.equal(postLogoutRefresh.status, 401);
  });

  it('enforces rate limiting on /auth/login with 429 RATE_LIMITED', async () => {
    for (let i = 0; i < 5; i += 1) {
      const attempt = await injectRequest(app, {
        method: 'POST',
        url: '/auth/login',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'editor@example.com', password: 'WrongPassword1!' }),
      });
      assert.equal(attempt.status, 401);
    }

    const limited = await injectRequest(app, {
      method: 'POST',
      url: '/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'editor@example.com', password: 'WrongPassword1!' }),
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.code, 'TOO_MANY_REQUESTS');
    assert.ok(limited.headers['retry-after']);
  });
});
