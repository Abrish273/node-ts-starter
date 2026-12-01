# Test plan

- Happy path: `GET /health`, `POST /auth/login`, `GET /resources` (`viewer`/`editor`), `POST /resources` (`editor`)
- Failure path: Unauthorized writes (`viewer` -> `403 FORBIDDEN`), missing/invalid token (`401 UNAUTHORIZED`), malformed JSON & unknown fields (`400 VALIDATION_ERROR`)
- Acceptance: Reject invalid input and unauthorized writes; verify `x-request-id` on both success and error responses

## Execution Evidence
- **Date:** 2026-12-01
- **Environment:** macOS, Node.js `v20.19.6`, npm `10.8.2`
- **Command:** `npm test` (`node --test tests/**/*.test.js`)
- **Result:** 12 tests across 4 suites passed (`pass 12`, `fail 0`, `skipped 0`, duration ~505ms)
  - `tests/integration/api.test.js` (4/4 passed)
  - `tests/unit/crypto.test.js` (3/3 passed)
  - `tests/unit/rbac.test.js` (2/2 passed)
  - `tests/unit/validators.test.js` (3/3 passed)
