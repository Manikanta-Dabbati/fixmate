# Initial architecture

**Puncture assistance update.** For two-, three- and four-wheelers, automatic matching and technician acceptance supersede the original manual approval plan below. The local demo uses sample prices and locations. Other services retain their existing planning baseline.

```text
Customer browser
    └── Next.js (React + TypeScript)
            └── Spring Boot REST API
                    └── PostgreSQL

Administrator ── reviews requests and coordinates assignments manually in WhatsApp
```

The first increment keeps the backend as a modular monolith. The customer page currently provides the approved service overview. The API exposes a health endpoint and a read-only catalog so the frontend/backend boundary is established before booking details are implemented.

## API conventions

- Base path: `/api/v1`
- JSON responses use stable, explicit fields.
- The catalog is server-owned and intentionally limited to the approved V1 options.
- Booking creation and administrative actions are not exposed until the open workflow/security decisions are settled.

## Data and privacy

Use PostgreSQL for durable application data. Do not store secrets in source control. When booking fields are approved, collect only information needed to fulfil the service and define retention/access controls before launch.
