# Fixmate

> Hyderabad roadside assistance, vehicle maintenance, and household appliance repair dispatch platform — built with Spring Boot 3.5, PostgreSQL 17, Flyway (V1–V9), Next.js 16, and OpenID Connect.

[![Java 21](https://img.shields.io/badge/Java-21-007396.svg?logo=openjdk&logoColor=white)](backend/pom.xml)
[![Spring Boot 3.5](https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F.svg?logo=springboot&logoColor=white)](backend/pom.xml)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17%20%2B%20Flyway%20V1--V9-4169E1.svg?logo=postgresql&logoColor=white)](backend/src/main/resources/db/migration)
[![Next.js 16](https://img.shields.io/badge/Next.js-16%20%2B%20React%2019-000000.svg?logo=nextdotjs&logoColor=white)](frontend/package.json)
[![Backend Tests](https://img.shields.io/badge/Backend%20Tests-18%20PG%20Suites-success.svg)](backend/src/test/java)
[![Frontend Tests](https://img.shields.io/badge/Frontend%20Tests-9%20Passed-success.svg)](frontend/tests)
[![CI](https://img.shields.io/badge/CI-Verify%20Workflow-2088FF.svg?logo=githubactions&logoColor=white)](.github/workflows/verify.yml)

---

## Feature Status

| Capability | Status | Notes |
|---|---|---|
| **Authenticated Multi-Role Workspace** | Implemented | OIDC login + CSRF + RBAC (`CUSTOMER`, `TECHNICIAN`, `ADMIN`) in `/workspace` |
| **Unified Dispatch & 15 km Puncture Matching** | Implemented | PostgreSQL `pg_advisory_xact_lock`, rating tie-breaker, 120s urgent offer expiry (`application.yml`), fail-closed expiry |
| **Scheduled Slots & Multi-Skill Capacity** | Implemented | Flyway V1–V9: future scheduling window, duration-aware capacity triggers, technician skills & presence |
| **Operations, Quotes, Chat & Payments** | Implemented | Arrive → inspect → quote → approve → complete, booking chat, UPI/cash settlement receipts, reconciliation, escalation & delay detection |
| **Secure Booking Photos** | Implemented | ImageIO validation/re-encoding stored in PostgreSQL with role/assignment-checked access |
| **Local Puncture Simulator (`/puncture`)** | Implemented | Unauthenticated `demo` profile backed by dedicated `puncture_demo_job` table (Hyderabad demo technicians) |
| **Production Infra & Tests** | Implemented | Docker Compose, Caddy HTTPS gateway, GitHub Actions CI, **18 PostgreSQL test suites**, **9 frontend tests** |
| **Full Local Auth + Live Payments Polish** | Ongoing | Needs production OIDC provider, external payment gateway verification, and multi-instance session store |

---

## Architecture

```mermaid
flowchart LR
    U["Customer / Technician / Admin\n(Desktop or Mobile Browser)"] --> C["Caddy HTTPS Gateway\n(Production)"]
    C --> W["Next.js 16 + React 19\n(/, /workspace, /puncture)"]
    W -->|"/api/v1/*"| A["Spring Boot 3.5 API\n(OIDC + CSRF + JdbcTemplate)"]
    A --> DB[("PostgreSQL 17\nFlyway V1–V9")]
    A --> IMG["ImageIO Photo\nSanitizer"]
    A -.->|"Auth"| IDP["OpenID Connect\nProvider"]
```

---

## Local Development & LAN Testing

### Prerequisites
- **Java 21**, **Maven 3.9+**, **Node.js 22+**, **npm**, and **Docker Desktop** (for PostgreSQL 17).

### 1. Start PostgreSQL 17
```powershell
docker compose up -d db
```

### 2. Start the Backend (`demo` profile for `/puncture` simulator)
```powershell
cd backend
mvn spring-boot:run "-Dspring-boot.run.profiles=demo"
```
*(For the full authenticated `/workspace` API, run with `-Dspring-boot.run.profiles=production` and configure `DATABASE_URL`, `PUBLIC_ORIGIN`, `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, and `FIXMATE_ADMIN_SUBJECT` — see [DEPLOY.md](DEPLOY.md).)*

### 3. Start the Next.js Frontend (Desktop & LAN)
```powershell
cd frontend
npm ci
# Desktop + phones/tablets on same Wi-Fi/Hotspot:
npx next dev -H 0.0.0.0 -p 3000
```
- **Desktop:** `http://localhost:3000/` (`/` landing page, `/workspace` app + dev-mode QA preview, `/puncture` simulator)
- **Phone / Tablet:** `http://<your-PC-LAN-IP>:3000/`

> **Warning:** Enable the `demo` profile **only** locally — it exposes simulated technician controls without authentication and uses a separate `puncture_demo_job` table.

---

## Verification & Testing

```powershell
# Frontend unit tests & lint
cd frontend
npm test        # 9 tests (preview isolation & fail-closed offer expiry)
npm run lint    # ESLint (0 errors)

# Backend PostgreSQL integration suites (18 test classes; requires dedicated PG 17 test DB)
# See .github/workflows/verify.yml and scripts/test-backend.ps1
```

---

## Repository Structure

```text
fixmate/
├── backend/
│   ├── src/main/java/in/fixmate/api/   # Catalog, operations, dispatch, slots, photos, security, demo
│   ├── src/main/resources/db/migration # Flyway V1–V9 SQL migrations
│   └── src/test/java/                  # 18 PostgreSQL integration test suites
├── frontend/
│   ├── app/                            # Next.js App Router (/, /puncture, /workspace)
│   └── tests/                          # 9 Node test assertions
├── deploy/                             # Database init scripts
├── docs/                               # Architecture, scope & milestone notes
├── scripts/                            # PowerShell verification scripts
├── Caddyfile
├── docker-compose.yml
├── compose.production.yml
└── DEPLOY.md
```

See [DEPLOY.md](DEPLOY.md) for staging/production configuration and operational checks.
