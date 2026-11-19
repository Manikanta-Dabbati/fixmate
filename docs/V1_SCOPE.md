# Fixmate V1 scope

**Puncture assistance update.** For two-, three- and four-wheelers, automatic matching and technician acceptance supersede the original manual approval plan below. The local demo uses sample prices and locations. Other services retain their existing planning baseline.

## Approved customer services

| Service family | V1 options |
| --- | --- |
| Vehicle Services | Roadside Assistance; Repair & Maintenance |
| Household Appliance Repairs | AC; TV; Washing Machine |

The service catalog must not show unrelated household categories, independent vendors, invented prices, or unapproved features. V1 is a service request and administration workflow, not a marketplace.

## Confirmed operating flow

1. A customer requests a service.
2. An administrator reviews and approves or declines the request.
3. After approval, an administrator coordinates employee assignment manually through WhatsApp.
4. The customer can see the request status.

The system must not approve requests automatically or automatically dispatch employees.

## Technology direction

- Frontend: React with Next.js and TypeScript
- Backend: Java with Spring Boot, organized as a modular monolith
- Database: PostgreSQL
- Backend persistence: Spring Data JPA when the booking workflow is introduced
- Authentication: Spring Security after account and recovery requirements are settled

## Deferred or undecided

Email OTP, password reset, and email booking alerts were deferred. A secure account verification and recovery plan is still required before public launch. Other unresolved product rules are listed in [`OPEN_DECISIONS.md`](OPEN_DECISIONS.md).
