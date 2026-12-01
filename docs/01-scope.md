# Scope

## Project Overview
Production-ready TypeScript Node.js API starter with authentication, RBAC, validation, and structured error handling.

## In Scope
- **TypeScript** implementation with strict type safety
- **JWT Authentication** with short-lived access tokens and rotating refresh tokens
- **Role-Based Access Control (RBAC)** with deny-by-default permissions
- **Input Validation** using Joi with structured error responses
- **PostgreSQL** data persistence with connection pooling
- **Request Correlation** via `x-request-id` headers
- **Security Middleware** (rate limiting, security headers, CORS)
- **Structured JSON Logging** for observability
- **Database Migrations** with version tracking
- **Health Check Endpoint** with database connectivity verification

## Technology Stack
- **Runtime:** Node.js 20.19.0 (LTS)
- **Language:** TypeScript 5.7.2 with strict mode
- **Database:** PostgreSQL 14+ with `pg` driver
- **Validation:** Joi 17.13.3
- **Testing:** Node.js built-in test runner with tsx
- **Code Quality:** ESLint + Prettier + TypeScript strict checks
- **Build Tool:** TypeScript compiler (tsc)
- **Dev Tools:** tsx for development with auto-reload

## Explicit Exclusions
- Full identity provider (OAuth, SAML)
- Password recovery/reset flows
- Email notifications
- Admin UI or dashboard
- File uploads
- WebSocket/real-time features
- Multi-tenancy
- Internationalization (i18n)
- GraphQL API
- Microservices architecture

## Acceptance Criteria
✅ **Security:**
- Reject invalid input with structured `400 VALIDATION_ERROR`
- Reject unauthorized writes with `401 UNAUTHORIZED` or `403 FORBIDDEN`
- Hash passwords with scrypt
- Sign JWTs with HMAC SHA-256
- Apply security headers (CSP, X-Frame-Options, etc.)

✅ **Reliability:**
- Request correlation via `x-request-id`
- Bounded connection pooling (max 10 connections)
- Request timeouts (5000ms default)
- Graceful shutdown with connection draining

✅ **Observability:**
- Structured JSON logs with timestamps and request IDs
- Health check endpoint with database status
- Database connection verification on startup

✅ **Code Quality:**
- TypeScript strict mode with no `any` types
- ESLint with TypeScript rules (all checks pass)
- Prettier formatting (all files formatted)
- Successful production build to `dist/`

## Stop Rule
Do not expand beyond this vertical slice. Additional features require:
1. Explicit scope definition and acceptance criteria
2. Architecture decision record
3. Test plan
4. Working implementation with tests

Design-only work requires a reviewed scenario, not executable code.
