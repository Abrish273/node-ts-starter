# Data Models and API Contracts

## TypeScript Domain Types

### Core Interfaces (`src/types/index.ts`)

```typescript
interface User {
  id: string;              // UUID
  email: string;           // Lowercase, validated
  passwordHash: string;    // scrypt hash
  role: string;            // admin, editor, viewer
  isActive: boolean;
  createdAt: string;       // ISO 8601
}

interface AuthUser {
  userId: string;
  email: string;
  role: string;
}

interface Resource {
  id: string;              // UUID
  title: string;           // 3-120 chars
  description: string;     // Max 1000 chars
  status: string;          // draft, active, archived
  createdBy: string;       // User UUID
  createdAt: string;       // ISO 8601
  updatedAt: string;       // ISO 8601
}

interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string;       // SHA-256 hash
  expiresAt: Date;
  revokedAt: Date | null;
}
```

## Database Schema

## Entities

### `roles`
| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | Primary key | Unique role identifier |
| `name` | `VARCHAR(32)` | Unique, Not Null | `admin`, `editor`, `viewer` |
| `permissions` | `TEXT[]` | Not Null | Explicit allow-list (e.g., `resources:read`, `resources:write`) |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Creation timestamp |

### `users`
| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | Primary key | Unique user identifier |
| `email` | `VARCHAR(255)` | Unique, Not Null | Normalized lowercase email |
| `password_hash` | `TEXT` | Not Null | `scrypt` salted hash (`salt:derivedKey`) |
| `role_id` | `UUID` | Foreign key -> `roles(id)` | Least-privilege role assignment |
| `is_active` | `BOOLEAN` | Not Null, Default `true` | Inactive users are denied login |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Creation timestamp |

### `resources`
| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | Primary key | Unique resource identifier |
| `title` | `VARCHAR(120)` | Not Null, 3–120 chars | Human-readable resource title |
| `description` | `VARCHAR(1000)` | Not Null, Default `''` | Optional resource description |
| `status` | `VARCHAR(16)` | Not Null, Default `'draft'` | Allowed: `draft`, `active`, `archived` |
| `created_by` | `UUID` | Foreign key -> `users(id)` | Authenticated creator user ID |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Last update timestamp |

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
    "status": "ok",
    "service": "nodejs-api-starter",
    "timestamp": "2026-12-01T10:00:00.000Z"
  }
  ```

### `POST /auth/login`
- **Auth:** Public
- **Request:** `{ "email": "string (valid email)", "password": "string (min 8 chars)" }`
- **Response `200 OK`:**
  ```json
  {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 3600,
    "user": {
      "id": "<uuid>",
      "email": "editor@example.com",
      "role": "editor",
      "permissions": ["resources:read", "resources:write"]
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`

### `GET /resources`
- **Auth:** Bearer JWT + `resources:read` permission (`admin`, `editor`, `viewer`)
- **Query:** Optional `status` (`draft` | `active` | `archived`), `limit` (1–100, default 50)
- **Response `200 OK`:**
  ```json
  {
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
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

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
    "data": {
      "id": "<uuid>",
      "title": "New Protected Resource",
      "description": "",
      "status": "draft",
      "createdBy": "<uuid>",
      "createdAt": "2026-12-01T10:00:00.000Z",
      "updatedAt": "2026-12-01T10:00:00.000Z"
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `413 PAYLOAD_TOO_LARGE`

## Integrity, Request ID, and Error Semantics
- Every request receives an `x-request-id` response header (echoing a valid incoming `x-request-id` or generating a UUID v4).
- All error responses use a uniform JSON envelope:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | PAYLOAD_TOO_LARGE | INTERNAL_ERROR",
      "message": "Human-readable error summary",
      "details": [],
      "requestId": "<uuid>"
    }
  }
  ```
- Deny-by-default RBAC: any route without an explicit permission grant or any user lacking the required permission is rejected with `403 FORBIDDEN`.
- Unknown JSON fields in request bodies are rejected (`400 VALIDATION_ERROR`) to prevent mass-assignment.
