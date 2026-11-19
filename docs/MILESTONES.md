# Development milestones

**Puncture assistance update.** For two-, three- and four-wheelers, automatic matching and technician acceptance supersede the original manual approval plan below. The local demo uses sample prices and locations. Other services retain their existing planning baseline.

## 1. Local foundation — started

- Next.js customer home screen with the approved V1 service catalog.
- Spring Boot health and catalog API.
- Local PostgreSQL service.
- Documented open decisions and workflow boundaries.

## 2. Booking model and submission

After approving the required request fields and customer identity approach, add PostgreSQL migrations/entities, validation, and customer request submission. New requests must start in a review-pending state.

## 3. Admin review

After approving roles and status transitions, add protected admin views/actions for approval or decline and an audit trail. No automatic approval.

## 4. Manual assignment and customer status

Record an administrator-coordinated employee assignment after approval. WhatsApp remains a manual communication channel; do not build automated dispatch. Show only approved customer-visible statuses.

## 5. Launch readiness

Resolve account recovery, security/access, privacy/retention, support, deployment, monitoring, and operational policies before public launch.
