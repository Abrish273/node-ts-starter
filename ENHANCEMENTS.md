# Recommended Enhancements (Out of MVP Scope)

Per `docs/01-scope.md`, the current implementation is intentionally bounded to a single protected vertical slice (`POST /auth/login`, `GET /resources`, `POST /resources`, `GET /health`) with zero external runtime dependencies and an in-memory synthetic store.

When graduating this starter toward a full production service, consider adding the following enhancements:

## 1. Live PostgreSQL Adapter & Migrations
- Add `pg` connection pooling (`pg.Pool`) with bounded `connectionTimeoutMillis`, `idleTimeoutMillis`, and `statement_timeout`.
- Implement a `PostgresResourceRepository` and `PostgresUserRepository` conforming to the same repository interface as `src/repositories/memoryStore.js`, selected via `STORAGE_DRIVER=postgres|memory`.
- Add versioned SQL migrations using `node-pg-migrate` or `prisma` / `drizzle-kit` on top of `db/schema.sql`.

## 2. Security Hardening & Token Lifecycle
- **Refresh Tokens & Revocation:** Add short-lived access tokens (15m) paired with rotating refresh tokens stored as hashes in PostgreSQL.
- **Rate Limiting & Brute-Force Protection:** Add sliding-window rate limiting (e.g., Redis-backed) on `POST /auth/login` and per-IP/per-user quotas.
- **Security Headers & CORS:** Add strict `CORS` allow-lists, `Strict-Transport-Security`, `X-Content-Type-Options`, and `Content-Security-Policy` headers.
- **Password Policy & Account Lockout:** Enforce password complexity rules and temporary lockouts after repeated failed logins.

## 3. Observability & Operations
- **OpenAPI / Swagger:** Generate OpenAPI 3.1 specs from request/response schemas and serve interactive API docs in non-production environments.
- **OpenTelemetry Tracing & Metrics:** Export HTTP latency histograms, DB query spans, and error counters (Prometheus `/metrics` or OTLP).
- **Log Aggregation:** Route structured JSON logs from `src/utils/logger.js` to centralized log storage (Datadog, Loki, CloudWatch).

## 4. Full Resource Lifecycle & Pagination
- Add `GET /resources/:id`, `PATCH /resources/:id`, and `DELETE /resources/:id` with state-transition validation (`draft` -> `active` -> `archived`).
- Replace `limit`-only listing with cursor-based pagination (`cursor`, `nextCursor`) for large datasets.
