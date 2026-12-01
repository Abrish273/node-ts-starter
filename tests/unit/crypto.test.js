import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generateRefreshToken,
  hashPassword,
  hashToken,
  signJwt,
  verifyJwt,
  verifyPassword,
} from '../../src/utils/crypto.js';

const TEST_SECRET = 'test-only-synthetic-jwt-secret-minimum-32-chars';

describe('crypto utilities', () => {
  it('hashes and verifies passwords using scrypt', () => {
    const hash = hashPassword('StrongPass123!');
    assert.ok(hash.includes(':'));
    assert.equal(verifyPassword('StrongPass123!', hash), true);
    assert.equal(verifyPassword('WrongPass123!', hash), false);
  });

  it('signs and verifies valid HS256 JWT tokens', () => {
    const token = signJwt({ sub: 'user-1', role: 'editor' }, TEST_SECRET, 300);
    const decoded = verifyJwt(token, TEST_SECRET);
    assert.ok(decoded);
    assert.equal(decoded.sub, 'user-1');
    assert.equal(decoded.role, 'editor');
  });

  it('rejects tampered or expired JWT tokens', () => {
    const token = signJwt({ sub: 'user-1', role: 'editor' }, TEST_SECRET, 300);
    const tampered = `${token.slice(0, -2)}xx`;
    assert.equal(verifyJwt(tampered, TEST_SECRET), null);

    const expired = signJwt({ sub: 'user-1', role: 'editor' }, TEST_SECRET, -10);
    assert.equal(verifyJwt(expired, TEST_SECRET), null);
  });

  it('generates opaque refresh tokens and deterministic SHA-256 hashes', () => {
    const tokenA = generateRefreshToken();
    const tokenB = generateRefreshToken();
    assert.notEqual(tokenA, tokenB);
    assert.ok(tokenA.length >= 32);
    assert.equal(hashToken(tokenA).length, 64);
    assert.equal(hashToken(tokenA), hashToken(tokenA));
  });
});
