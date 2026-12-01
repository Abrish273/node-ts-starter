# Architecture

Conceptual dependency/processing sketch (not a deployed topology).

```mermaid
flowchart LR
  N0["HTTP API"]
  N1["Auth middleware"]
  N2["Resource service"]
  N3["PostgreSQL"]
  N0 --> N1
  N1 --> N2
  N2 --> N3
```

## Decision record
**Risk:** Unauthorized writes and malformed inputs.

**Proposed decision:** Central middleware and deny-by-default permissions.

**Alternative:** simpler synchronous or manual processing where applicable; evaluate operational cost against reliability requirements.

**Validation:** Reject invalid input and unauthorized writes; verify request ID.

## Operational boundary
Use synthetic data, local dependencies, least privilege, structured logs and bounded timeouts where applicable. Capacity and availability targets require client workload discovery.
