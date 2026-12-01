# Node.js API Starter

**Delivery:** MVP | **Status:** implemented and locally verified (PostgreSQL repository + Joi validation).

## Client problem
Reusable secure API foundation.

## Proposed solution
One protected resource (`resources`) backed by PostgreSQL (`pg`), strict Joi input validation, modular routes (`src/routes/`), deny-by-default RBAC (`admin`, `editor`, `viewer`), `x-request-id` correlation, and structured JSON errors.

## Quick Start Guide

### Prerequisites
- Node.js `>=20.19.0 <21.0.0`
- PostgreSQL 18 (or Docker via `docker-compose.yml`)

### 1. Install dependencies & configure environment
```bash
npm install
cp .env.example .env
```
In `NODE_ENV=production`, both `JWT_SECRET` (32+ chars) and `DATABASE_URL` are mandatory.

### 2. Start PostgreSQL, run migrations & seed synthetic data
```bash
docker compose up -d
npm run db:migrate
npm run db:seed
```
`npm run db:migrate` applies versioned SQL migrations from `src/db/migrations/` (tracking applied versions in `schema_migrations`), and `npm run db:seed` inserts synthetic test accounts with `scrypt` password hashes:
- `admin@example.com` / `AdminPass123!` (`resources:read`, `resources:write`)
- `editor@example.com` / `EditorPass123!` (`resources:read`, `resources:write`)
- `viewer@example.com` / `ViewerPass123!` (`resources:read` only)

### 3. Run automated tests
```bash
npm test
```
Runs unit tests (`tests/unit/*.test.js`, including `postgresStore.test.js` and Joi validator tests) and in-process integration tests (`tests/integration/api.test.js`) using `node --test`.

### 4. Start the API server
```bash
npm start
# or with auto-reload during development:
npm run dev
```
The server listens on `http://127.0.0.1:3000` by default.

### 5. Try the endpoints (`curl`)
```bash
# Health check (reports API and PostgreSQL status: 200 ok / 503 degraded)
curl -i http://127.0.0.1:3000/health

# Login as editor (returns short-lived accessToken + rotating refreshToken)
LOGIN_JSON=$(curl -s -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"editor@example.com","password":"EditorPass123!"}')
TOKEN=$(echo "$LOGIN_JSON" | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).accessToken")
REFRESH_TOKEN=$(echo "$LOGIN_JSON" | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).refreshToken")

# Rotate refresh token
curl -i -X POST http://127.0.0.1:3000/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"

# Revoke refresh token on logout
curl -i -X POST http://127.0.0.1:3000/auth/logout \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"

# Create a protected resource (persisted in PostgreSQL)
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
   With PostgreSQL + server running (`npm start`), run `bash scripts/smoke-test.sh` to verify `200`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `201 Created`, and `x-request-id` headers end-to-end.
2. **Local PostgreSQL Container (`docker-compose.yml` + `db/`):**
   Run `docker compose up -d && npm run db:seed`.
3. **GitHub Actions CI (`.github/workflows/ci.yml`):**
   Runs `npm ci`, `npm run check`, and `npm test` on Node 20 for pushes and pull requests.

## Review order
1. [Scope](docs/01-scope.md)
2. [Architecture](docs/02-architecture.md)
3. [Data and interfaces](docs/03-data-and-contracts.md)
4. [Quality and demo](docs/04-quality-and-demo.md)
5. [Recommended enhancements](ENHANCEMENTS.md)

## Limitations
- Automated tests use a mocked `pg.Pool` / repository stub so `npm test` runs deterministically offline without a live PostgreSQL socket; live SQL execution requires starting PostgreSQL (`docker compose up -d && npm run db:seed`).
- Not production-ready until environment-specific security, load, backup/restore, and operational validation are complete (see `ENHANCEMENTS.md`).
