# Architecture

## System Overview

Production-ready TypeScript Node.js API with layered architecture, strong typing, and clean separation of concerns.

```mermaid
flowchart TB
    Client[HTTP Client]
    Server[Node.js HTTP Server]
    
    subgraph Application Layer
        App[app.ts - Request Handler]
        Middleware[Middleware Pipeline]
        Routes[Route Matcher]
    end
    
    subgraph Security Layer
        Auth[JWT Authentication]
        RBAC[Role-Based Access Control]
        RateLimit[Rate Limiting]
        Validate[Input Validation]
    end
    
    subgraph Business Layer
        Controllers[Controllers]
        Services[Services]
    end
    
    subgraph Data Layer
        Repositories[Repositories]
        Pool[Connection Pool]
    end
    
    subgraph Infrastructure
        PostgreSQL[(PostgreSQL)]
        Logger[Structured Logger]
    end
    
    Client -->|HTTP Request| Server
    Server --> App
    App --> Middleware
    Middleware --> Auth
    Middleware --> RBAC
    Middleware --> RateLimit
    Middleware --> Validate
    Middleware --> Routes
    Routes --> Controllers
    Controllers --> Services
    Services --> Repositories
    Repositories --> Pool
    Pool --> PostgreSQL
    App -.->|Log Events| Logger
```

## Architectural Layers

### 1. Entry Point (`server.ts`)
- **Responsibility:** Bootstrap HTTP server with graceful shutdown
- **Key Features:**
  - Database connection verification on startup
  - Signal handling (SIGINT, SIGTERM)
  - Request/header timeouts
  - Clean resource cleanup

### 2. Application Core (`app.ts`)
- **Responsibility:** HTTP request orchestration
- **Key Features:**
  - Route matching with regex patterns
  - Middleware pipeline execution
  - JSON body parsing with size limits
  - Error handling and response serialization
  - Request correlation (`x-request-id`)

### 3. Middleware Layer
Modular middleware components that execute in order:

| Middleware | File | Purpose |
|------------|------|---------|
| **Request ID** | `requestId.ts` | Attach/generate correlation ID |
| **Security Headers** | `securityHeaders.ts` | Apply CSP, X-Frame-Options, CORS |
| **Rate Limiting** | `rateLimit.ts` | Fixed-window rate limiting by IP |
| **Authentication** | `auth.ts` | JWT verification and user extraction |
| **Authorization** | `rbac.ts` | Deny-by-default permission checks |
| **Validation** | `validate.ts` | Joi schema validation for body/query |
| **Error Handler** | `errorHandler.ts` | Structured JSON error responses |

### 4. Routes (`routes/`)
- **Pattern-based routing** using RegExp for path matching
- **Route metadata** includes auth, permission, and rate-limiting flags
- **Modular route files** for health, auth, and resources

### 5. Controllers (`controllers/`)
- **Thin HTTP adapters** that transform requests/responses
- **No business logic** - delegate to services
- **Type-safe context** with `RequestContext` interface

### 6. Services (`services/`)
- **Business logic layer** with transaction boundaries
- **Stateless operations** that coordinate repositories
- **Type-safe interfaces** for all operations

### 7. Repositories (`repositories/`)
- **Data access layer** with parameterized queries
- **PostgreSQL-specific** implementations
- **Connection pooling** for efficiency
- **Type-safe result mapping** from database rows to domain models

### 8. Database (`db/`)
- **Connection pool** with bounded resources (max 10)
- **Migration system** with version tracking in `schema_migrations`
- **Seed scripts** for local development

### 9. Utilities (`utils/`)
| Utility | Purpose |
|---------|---------|
| `crypto.ts` | JWT signing/verification, password hashing, token generation |
| `errors.ts` | Structured error classes with HTTP status codes |
| `logger.ts` | JSON structured logging with log levels |

### 10. Type Definitions (`types/`)
- **Domain types** (`User`, `Resource`, `RefreshToken`)
- **HTTP types** (`RequestContext`, `RouteResult`, `Route`)
- **Shared interfaces** across the application

## Decision Records

### ADR-001: TypeScript with Strict Mode
**Risk:** Runtime type errors, `null`/`undefined` bugs

**Decision:** Use TypeScript 5.7+ with strict mode enabled
- `strict: true` in `tsconfig.json`
- `noUncheckedIndexedAccess: true` for array safety
- No `any` types allowed (enforced by ESLint)

**Rationale:**
- Catch type errors at compile time
- Self-documenting code with types
- Better IDE support and refactoring
- Industry standard for production Node.js

**Validation:** TypeScript compilation passes with zero errors

---

### ADR-002: Deny-by-Default RBAC
**Risk:** Unauthorized access to protected resources

**Decision:** Implement explicit permission matrix with no defaults

**Rationale:**
- Security by default (fail closed)
- Clear permission requirements per endpoint
- Easy to audit access controls

**Implementation:**
```typescript
const ROLE_PERMISSIONS = {
  admin: ['resources:read', 'resources:write'],
  editor: ['resources:read', 'resources:write'],
  viewer: ['resources:read']
}
```

**Validation:** `403 FORBIDDEN` for missing permissions

---

### ADR-003: JWT + Rotating Refresh Tokens
**Risk:** Token theft, session hijacking

**Decision:**
- Short-lived access tokens (15 min)
- Long-lived refresh tokens (7 days) stored in database
- Refresh token rotation on use
- Token revocation on logout

**Rationale:**
- Minimize exposure window for stolen access tokens
- Enable server-side revocation
- Balance security with user experience

**Validation:** Tokens expire and can be revoked

---

### ADR-004: Structured JSON Logging
**Risk:** Poor observability, difficult debugging

**Decision:** Emit newline-delimited JSON logs to stdout/stderr

**Format:**
```json
{
  "timestamp": "2026-12-01T10:00:00.000Z",
  "level": "info",
  "message": "Request completed",
  "requestId": "uuid",
  "statusCode": 200,
  "durationMs": 45
}
```

**Rationale:**
- Machine-readable logs
- Easy to aggregate in log systems
- Request correlation via `requestId`

---

### ADR-005: Bounded Resource Limits
**Risk:** Resource exhaustion, DoS attacks

**Decision:** Apply hard limits throughout:
- Database pool: max 10 connections
- Request timeout: 5000ms
- Body size: 64KB
- Rate limit: 10 requests/minute for auth endpoints

**Rationale:** Prevent unbounded resource consumption

---

### ADR-006: Native Node.js Test Runner
**Risk:** Additional test framework dependencies

**Decision:** Use Node.js built-in `node:test` module

**Rationale:**
- Zero additional dependencies
- Fast startup time
- Native TypeScript support via `tsx`
- Sufficient for unit/integration tests

## Data Flow

### Authentication Flow
```
1. POST /auth/login
   ↓
2. Validate credentials (Joi)
   ↓
3. Verify password (scrypt)
   ↓
4. Query user + role from PostgreSQL
   ↓
5. Generate JWT (HS256) + refresh token
   ↓
6. Store hashed refresh token in database
   ↓
7. Return tokens + user info
```

### Protected Request Flow
```
1. GET/POST /resources
   ↓
2. Extract JWT from Authorization header
   ↓
3. Verify JWT signature and expiration
   ↓
4. Check required permission in RBAC matrix
   ↓
5. Execute business logic via service
   ↓
6. Query/insert via repository
   ↓
7. Return structured JSON response
```

## Security Boundaries

### Input Validation
- **All inputs validated** via Joi schemas
- **Unknown fields rejected** (no mass-assignment)
- **SQL injection prevented** via parameterized queries
- **XSS prevented** via JSON responses (no HTML rendering)

### Authentication & Authorization
- **JWT verification** on every protected endpoint
- **Permission checks** before business logic execution
- **Rate limiting** on auth endpoints (10 req/min)
- **Password hashing** with scrypt (16-byte salt, 64-byte key)

### Output Security
- **Security headers** on all responses
- **CORS** with explicit origin allowlist
- **No stack traces** in production errors
- **Request IDs** for audit trails

## Operational Boundaries

### Resource Limits
| Resource | Limit | Rationale |
|----------|-------|-----------|
| DB Connections | 10 | Prevent connection pool exhaustion |
| Request Timeout | 5s | Prevent slow loris attacks |
| Body Size | 64KB | Prevent memory exhaustion |
| Idle Timeout | 10s | Release unused connections |
| Statement Timeout | 3s | Kill runaway queries |

### Observability
- **Structured logs** at info/warn/error levels
- **Request correlation** via `x-request-id`
- **Health endpoint** with database status
- **Startup verification** of database connectivity

### Reliability
- **Graceful shutdown** drains connections
- **Connection retries** handled by `pg` driver
- **Transaction rollback** on migration failures
- **Bounded queues** (no unbounded growth)

## Development Workflow

```mermaid
flowchart LR
    Dev[Write TypeScript]
    TypeCheck[npm run typecheck]
    Lint[npm run lint]
    Format[npm run format]
    Build[npm run build]
    Test[npm test]
    
    Dev --> TypeCheck
    TypeCheck --> Lint
    Lint --> Format
    Format --> Build
    Build --> Test
```

## Deployment Considerations

### Environment Variables
All configuration via environment variables in `.env`:
- `NODE_ENV` (development/production)
- `DATABASE_URL` (PostgreSQL connection string)
- `JWT_SECRET` (min 32 characters)
- Port, host, timeouts, rate limits

### Production Checklist
- [ ] Set strong `JWT_SECRET` (32+ random characters)
- [ ] Configure production `DATABASE_URL`
- [ ] Set `NODE_ENV=production`
- [ ] Enable HTTPS/TLS termination (reverse proxy)
- [ ] Configure `CORS_ORIGIN` for allowed origins
- [ ] Run database migrations
- [ ] Monitor structured logs
- [ ] Set up health check polling

### Scaling Considerations
Current design is single-process. For scaling:
1. Run multiple instances behind load balancer
2. Use shared PostgreSQL instance
3. Consider Redis for rate limiting (currently in-memory)
4. Consider shared session store for refresh tokens
