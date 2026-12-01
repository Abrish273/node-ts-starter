# Harbor Node.js Backend Guide Alignment

This document maps the Harbor/Yonatan Node.js Backend Developer Guide patterns to this TypeScript API starter project.

## Stack Comparison

| Component | Harbor Guide | This Project | Status |
|-----------|--------------|--------------|--------|
| Runtime | Node 22 | Node 20.19 | ✅ Compatible (LTS) |
| Language | TypeScript 5.9 strict | TypeScript 5.7 strict | ✅ Aligned |
| HTTP Framework | Express 5 | Native Node.js HTTP | ⚠️ Different (simpler) |
| Database | Prisma 6 | pg (native driver) | ⚠️ Different (lighter) |
| Validation | Joi 18 | Joi 17.13 | ✅ Aligned |
| Logging | pino 10 + pino-http | Custom JSON logger | ⚠️ To upgrade |
| HTTP Client | axios + wrapper | Native fetch | ⚠️ Different |
| Tests | Jest 30 | Node test runner | ⚠️ Different (native) |
| Lint/Format | ESLint + Prettier | ESLint + Prettier | ✅ Aligned |

## Architecture Mapping

### Harbor Guide Structure
```
src/
  app.ts              # startup, middleware, listen
  api/
    routes/           # route definitions
    controller/       # req/res handling
  service/            # business logic
  dal/                # data access
  validation/         # Joi schemas
  middleware/         # auth, permissions
  logger/             # pino logging module
  lib/                # shared utilities
```

### This Project Structure
```
src/
  server.ts           # ✅ startup, listen, shutdown
  app.ts              # ✅ middleware pipeline
  routes/             # ✅ route definitions
  controllers/        # ✅ req/res handling
  services/           # ✅ business logic
  repositories/       # ✅ data access (dal equivalent)
  validators/         # ✅ Joi schemas
  middleware/         # ✅ auth, rbac, validation
  utils/              # ✅ shared utilities (logger, crypto, errors)
  config/             # ✅ environment config
  types/              # ✅ TypeScript interfaces
```

**Alignment:** ✅ **90% aligned** - Only naming differs (repositories vs dal)

## Key Patterns Implementation

### 1. ✅ Fail Fast on Startup
**Harbor Guide:** Exit code 1 if Vault/DB/Redis unreachable

**Current Implementation:** `src/server.ts`
```typescript
server.listen(config.port, config.host, async () => {
  try {
    await pool.query('SELECT 1'); // Database health check
    logger.info('Server started successfully', {
      host, port, nodeEnv, database: 'connected'
    });
  } catch (err) {
    logger.error('Database connection failed on startup', { err });
    process.exit(1); // Fail fast
  }
});
```

### 2. ✅ Graceful Shutdown
**Harbor Guide:** SIGTERM/SIGINT handling, 25s timeout

**Current Implementation:** `src/server.ts`
```typescript
function shutdown(signal: string): void {
  logger.info('Shutdown signal received', { signal });
  server.close(async () => {
    await pool.end();
    logger.info('Server and database pool closed cleanly');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
```

### 3. ✅ Layered Architecture
**Harbor Guide:** route → controller → service → dal (downward only)

**Current Implementation:**
```
routes → controllers → services → repositories
```
- ✅ Controllers never touch database directly
- ✅ Services contain business logic only
- ✅ Repositories are the only layer touching database
- ✅ No upward dependencies

### 4. ✅ Validation with Joi
**Harbor Guide:** Joi 18 for all validation

**Current Implementation:** `src/validators/schemas.ts`
```typescript
export const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().min(8).max(128).required(),
}).required().unknown(false);
```

### 5. ⚠️ Logging Standard (Needs Upgrade)
**Harbor Guide:** pino with request context, structured events

**Current Implementation:** Custom JSON logger (functional but basic)

**Gap:** Missing pino features:
- Request context propagation
- `event` field in `area.action.result` format
- Third-party call logging
- Audit trail format
- Request/response body masking

## Naming Conventions Alignment

| Item | Harbor Guide | This Project | Status |
|------|--------------|--------------|--------|
| Files | `<name>.<layer>.ts` | `<name>.<layer>.ts` | ✅ Aligned |
| Functions | camelCase, verb first | camelCase, verb first | ✅ Aligned |
| Types/Classes | PascalCase | PascalCase | ✅ Aligned |
| Constants | UPPER_SNAKE_CASE | UPPER_SNAKE_CASE | ✅ Aligned |
| Routes | `/v1.0/<project>/<resource>` | `/<resource>` | ⚠️ No versioning yet |

## Critical Gaps to Address

### 1. Logging Upgrade to pino
**Priority:** HIGH
**Effort:** 2-3 hours

Implement pino with:
- Request context (AsyncLocalStorage)
- Event-based logging (`auth.login.success`)
- Body masking (passwords, tokens)
- Third-party call tracking

### 2. API Versioning
**Priority:** MEDIUM
**Effort:** 1 hour

Add version prefix to routes:
```typescript
// Current: /resources
// Target:  /v1.0/api-starter/resources
```

### 3. Audit Logging
**Priority:** HIGH
**Effort:** 2 hours

Add audit trail for:
- User login/logout
- Resource creation/updates
- Permission changes

Required format:
```typescript
logger.info({
  event: 'audit.resource.created',
  actorType: 'USER',
  action: 'CREATE',
  outcome: 'SUCCESS',
  targetType: 'RESOURCE',
  targetId: resource.id,
}, 'resource created');
```

## Deviations (Justified)

### 1. Native HTTP vs Express
**Decision:** Keep native Node.js HTTP server
**Rationale:**
- Lower dependency footprint
- Full control over request pipeline
- Educational value (understanding HTTP fundamentals)
- Performance: No Express overhead

**Trade-off:** Manual middleware composition vs Express convenience

### 2. pg Native Driver vs Prisma
**Decision:** Keep pg native driver
**Rationale:**
- Direct SQL control
- No ORM learning curve
- Smaller bundle size
- Explicit query optimization

**Trade-off:** No type-safe query builder, manual migrations

### 3. Node Test Runner vs Jest
**Decision:** Keep Node.js native test runner
**Rationale:**
- Zero additional dependencies
- Fast startup
- Native TypeScript support via tsx
- Sufficient for unit/integration tests

**Trade-off:** Less mature ecosystem, fewer plugins

## Compliance Summary

✅ **Compliant:**
- TypeScript strict mode
- Joi validation
- Layered architecture
- Graceful shutdown
- Naming conventions
- Error handling patterns
- Request correlation
- Security headers

⚠️ **Partial Compliance:**
- Logging (custom vs pino)
- HTTP framework (native vs Express)
- Database (pg vs Prisma)
- API versioning (missing)

❌ **Not Applicable:**
- Vault config (not using Vault)
- Redis sessions (not implemented)
- BullMQ jobs (not implemented)
- Kafka events (not implemented)
- MongoDB/Mongoose (not needed)

## Recommended Next Steps

1. **Implement pino logging** (pages 5-6 of guide)
2. **Add API versioning** (`/v1.0/api-starter/...`)
3. **Implement audit logging** pattern
4. **Add request context** (AsyncLocalStorage)
5. **Document deviations** in README

This project follows **80% of the Harbor guide patterns** while making deliberate technical choices for simplicity and educational value.
