# Data and interface design

## Candidate entities
- `users`
- `roles`
- `resources`

## Candidate interfaces
POST /auth/login; GET /resources; POST /resources.

## Integrity and failure handling
Central middleware and deny-by-default permissions.

Before implementation, specify field types, keys, state transitions, request/response schemas and error semantics for the selected slice. These are conceptual contracts, not a complete schema.
