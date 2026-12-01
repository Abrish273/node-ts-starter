# Node.js API Starter

**Delivery:** MVP | **Status:** implemented and locally verified (synthetic in-memory store).

## Client problem
Reusable secure API foundation.

## Proposed solution
One protected resource (`resources`) with strict input validation, deny-by-default RBAC (`admin`, `editor`, `viewer`), `x-request-id` correlation, and structured JSON errors.

## Quick Start Guide

### Prerequisites
- Node.js `>=20.19.0 <21.0.0` (zero external npm runtime dependencies)

### 1. Configure environment (optional)
```bash
cp .env.example .env
```
In development/test mode, `src/config/env.js` provides safe synthetic defaults. In `NODE_ENV=production`, `JWT_SECRET` (32+ chars) is mandatory.

### 2. Run automated tests
```bash
npm test
```
Runs both unit tests (`tests/unit/*.test.js`) and in-process integration tests (`tests/integration/api.test.js`) using `node --test`.

### 3. Start the API server
```bash
npm start
# or with auto-reload during development:
npm run dev
```
The server listens on `http://127.0.0.1:3000` by default.

### 4. Try the endpoints (`curl`)

Seeded synthetic accounts (in `src/repositories/memoryStore.js`):
- `admin@example.com` / `AdminPass123!` (`resources:read`, `resources:write`)
- `editor@example.com` / `EditorPass123!` (`resources:read`, `resources:write`)
- `viewer@example.com` / `ViewerPass123!` (`resources:read` only)

```bash
# Health check
curl -i http://127.0.0.1:3000/health

# Login as editor
TOKEN=$(curl -s -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"editor@example.com","password":"EditorPass123!"}' | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).accessToken")

# Create a protected resource
curl -i -X POST http://127.0.0.1:3000/resources \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "x-request-id: demo-req-0001" \
  -d '{"title":"Audit Policy","description":"Initial policy","status":"active"}'

# List resources
curl -i http://127.0.0.1:3000/resources \
  -H "Authorization: Bearer $TOKEN"
```

## Optional Workflows

1. **Automated Smoke Test (`scripts/smoke-test.sh`):**
   With the server running (`npm start`), run `bash scripts/smoke-test.sh` to verify `200`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `201 Created`, and `x-request-id` headers end-to-end.
2. **Local PostgreSQL Schema (`docker-compose.yml` + `db/`):**
   Run `docker compose up -d` to start PostgreSQL 18 pre-initialized with `db/schema.sql` and `db/seed.sql`.
3. **GitHub Actions CI (`.github/workflows/ci.yml`):**
   Runs `npm run check` and `npm test` on Node 20 for pushes and pull requests.

## Review order
1. [Scope](docs/01-scope.md)
2. [Architecture](docs/02-architecture.md)
3. [Data and interfaces](docs/03-data-and-contracts.md)
4. [Quality and demo](docs/04-quality-and-demo.md)
5. [Recommended enhancements](ENHANCEMENTS.md)

## Limitations
- Uses an in-memory synthetic store (`src/repositories/memoryStore.js`) by default so the starter runs with zero external dependencies; see `ENHANCEMENTS.md` for live PostgreSQL adapter, rate limiting, refresh tokens, and observability guidance.
- Not production-ready until environment-specific security, load, backup/restore, and operational validation are complete.
