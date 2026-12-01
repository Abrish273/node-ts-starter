# Test plan

- Happy path: `GET /health` (200 DB up / 503 DB down), `POST /auth/login`, `POST /auth/refresh` (rotation), `POST /auth/logout` (revocation), `GET /resources` (`viewer`/`editor`), `POST /resources` (`editor`)
- Failure path: Unauthorized writes (`viewer` -> `403 FORBIDDEN`), missing/invalid/replayed token (`401 UNAUTHORIZED`), malformed JSON & unknown fields (`400 VALIDATION_ERROR`), login rate limiting (`429 RATE_LIMITED`)
- Acceptance: Reject invalid input and unauthorized writes; verify `x-request-id` and defensive security headers on responses

## Execution Evidence
- **Date:** 2026-12-01
- **Environment:** macOS, Node.js `v20.19.6`, npm `10.8.2`
- **Command:** `npm test` (`node --test tests/**/*.test.js`)
- **Result:** 19 tests across 5 suites passed (`pass 19`, `fail 0`, `skipped 0`, duration ~968ms)
  - `tests/integration/api.test.js` (7/7 passed; uses repository stub for offline execution)
  - `tests/unit/postgresStore.test.js` (3/3 passed; verifies parameterized SQL, `ping()`, and refresh token queries with mock `pg.Pool`)
  - `tests/unit/crypto.test.js` (4/4 passed)
  - `tests/unit/rbac.test.js` (2/2 passed)
  - `tests/unit/validators.test.js` (3/3 passed; Joi schemas)
