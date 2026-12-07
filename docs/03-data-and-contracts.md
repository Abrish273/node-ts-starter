# Data Models and API Contracts

## TypeScript Domain Types

### Core Interfaces (`src/types/index.ts`)

```typescript
interface User {
  id: string; // UUID
  email: string; // Lowercase, validated
  passwordHash: string; // scrypt hash
  role: string; // admin, editor, viewer
  isActive: boolean;
  createdAt: string; // ISO 8601
}

interface AuthUser {
  userId: string;
  email: string;
  role: string;
}

interface Resource {
  id: string; // UUID
  title: string; // 3-120 chars
  description: string; // Max 1000 chars
  status: string; // draft, active, archived
  createdBy: string; // User UUID
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string; // SHA-256 hash
  expiresAt: Date;
  revokedAt: Date | null;
}
```

## Database Schema

## Entities

### `roles`

| Field         | Type          | Constraints               | Notes                                                           |
| ------------- | ------------- | ------------------------- | --------------------------------------------------------------- |
| `id`          | `UUID`        | Primary key               | Unique role identifier                                          |
| `name`        | `VARCHAR(32)` | Unique, Not Null          | `admin`, `editor`, `viewer`                                     |
| `permissions` | `TEXT[]`      | Not Null                  | Explicit allow-list (e.g., `resources:read`, `resources:write`) |
| `created_at`  | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Creation timestamp                                              |

### `users`

| Field           | Type           | Constraints                | Notes                                    |
| --------------- | -------------- | -------------------------- | ---------------------------------------- |
| `id`            | `UUID`         | Primary key                | Unique user identifier                   |
| `email`         | `VARCHAR(255)` | Unique, Not Null           | Normalized lowercase email               |
| `password_hash` | `TEXT`         | Not Null                   | `scrypt` salted hash (`salt:derivedKey`) |
| `role_id`       | `UUID`         | Foreign key -> `roles(id)` | Least-privilege role assignment          |
| `is_active`     | `BOOLEAN`      | Not Null, Default `true`   | Inactive users are denied login          |
| `created_at`    | `TIMESTAMPTZ`  | Not Null, Default `NOW()`  | Creation timestamp                       |

### `resources`

| Field         | Type            | Constraints                 | Notes                                  |
| ------------- | --------------- | --------------------------- | -------------------------------------- |
| `id`          | `UUID`          | Primary key                 | Unique resource identifier             |
| `title`       | `VARCHAR(120)`  | Not Null, 3–120 chars       | Human-readable resource title          |
| `description` | `VARCHAR(1000)` | Not Null, Default `''`      | Optional resource description          |
| `status`      | `VARCHAR(16)`   | Not Null, Default `'draft'` | Allowed: `draft`, `active`, `archived` |
| `created_by`  | `UUID`          | Foreign key -> `users(id)`  | Authenticated creator user ID          |
| `created_at`  | `TIMESTAMPTZ`   | Not Null, Default `NOW()`   | Creation timestamp                     |
| `updated_at`  | `TIMESTAMPTZ`   | Not Null, Default `NOW()`   | Last update timestamp                  |

## State transitions (`resources.status`)

- `draft` -> `active` (valid on publish)
- `active` -> `archived` (valid on archive)
- Initial creation via `POST /resources` accepts `draft` (default) or `active`; `archived` is rejected on initial creation.

## Interfaces

### `GET /health`

- **Auth:** Public (no token required)
- **Response `200 OK`:**
  ```json
  {
    "statusCode": 200,
    "message": "Service healthy",
    "data": {
      "status": "ok",
      "service": "nodejs-api-starter",
      "database": { "status": "up" }
    },
    "timestamp": "2026-12-01T10:00:00.000Z",
    "internalCode": "SYS_HEALTH_1001"
  }
  ```

### `POST /auth/login`

- **Auth:** Public
- **Request:** `{ "email": "string (valid email)", "password": "string (min 8 chars)" }`
- **Response `200 OK`:**
  ```json
  {
    "statusCode": 200,
    "message": "Login successful",
    "data": {
      "accessToken": "<jwt>",
      "refreshToken": "<opaque-token>",
      "tokenType": "Bearer",
      "expiresIn": 900,
      "user": {
        "id": "<uuid>",
        "email": "editor@example.com",
        "role": "editor",
        "permissions": ["resources:read", "resources:write"]
      }
    },
    "timestamp": "2026-12-01T10:00:00.000Z",
    "internalCode": "AUTH_LOGIN_2001"
  }
  ```
- **Errors:** `400 BAD_REQUEST`, `401 UNAUTHORIZED`

### `POST /auth/refresh` and `POST /auth/logout`

- **Auth:** Public; both accept `{ "refreshToken": "<opaque-token>" }`.
- **Refresh:** Rotates the supplied token and returns a new token pair in the standard success envelope.
- **Logout:** Revokes the supplied refresh token and returns `{ "revoked": true }` in the standard success envelope.
- **Errors:** `400 BAD_REQUEST`, `401 UNAUTHORIZED` for refresh-token exchange.

### `GET /resources`

- **Auth:** Bearer JWT + `resources:read` permission (`admin`, `editor`, `viewer`)
- **Query:** Optional `status` (`draft` | `active` | `archived`), `limit` (1–100, default 50)
- **Response `200 OK`:**
  ```json
  {
    "statusCode": 200,
    "message": "Resources retrieved",
    "data": {
      "data": [
        {
          "id": "<uuid>",
          "title": "Sample Resource",
          "description": "Synthetic starter record",
          "status": "active",
          "createdBy": "<uuid>",
          "createdAt": "2026-12-01T10:00:00.000Z",
          "updatedAt": "2026-12-01T10:00:00.000Z"
        }
      ],
      "meta": { "count": 1 }
    },
    "timestamp": "2026-12-01T10:00:00.000Z",
    "internalCode": "RES_LIST_3001"
  }
  ```
- **Errors:** `400 BAD_REQUEST`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

### `POST /resources`

- **Auth:** Bearer JWT + `resources:write` permission (`admin`, `editor`)
- **Request:**
  ```json
  {
    "title": "string (3-120 chars, trimmed)",
    "description": "string (optional, max 1000 chars)",
    "status": "draft | active (optional, default: draft)"
  }
  ```
- **Response `201 Created`:**
  ```json
  {
    "statusCode": 201,
    "message": "Resource created",
    "data": {
      "id": "<uuid>",
      "title": "New Protected Resource",
      "description": "",
      "status": "draft",
      "createdBy": "<uuid>",
      "createdAt": "2026-12-01T10:00:00.000Z",
      "updatedAt": "2026-12-01T10:00:00.000Z"
    },
    "timestamp": "2026-12-01T10:00:00.000Z",
    "internalCode": "RES_CREATE_3002"
  }
  ```
- **Errors:** `400 BAD_REQUEST`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `413 PAYLOAD_TOO_LARGE`

## Integrity, Request ID, and Error Semantics

- Every request receives an `x-request-id` response header (echoing a valid incoming `x-request-id` or generating a UUID v4).
- All error responses use a uniform JSON envelope:
  ```json
  {
    "statusCode": 400,
    "message": "Invalid resource payload",
    "code": "BAD_REQUEST",
    "details": [],
    "timestamp": "2026-12-01T10:00:00.000Z",
    "internalCode": "VAL_INPUT_4001",
    "requestId": "<uuid>"
  }
  ```
- Deny-by-default RBAC: any route without an explicit permission grant or any user lacking the required permission is rejected with `403 FORBIDDEN`.
- Unknown JSON fields in request bodies are rejected (`400 BAD_REQUEST`) to prevent mass-assignment.
