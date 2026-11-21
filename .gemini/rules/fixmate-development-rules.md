# Fixmate Engineering & Development Guidelines

These rules govern all autonomous development, maintenance, and testing across the Fixmate platform.

---

## 1. Autonomous Execution & Verification
- Execute iteratively through **build -> test -> diagnose -> fix -> retest** cycles without prompting for permission on routine tasks.
- Verify every code change with real test suites and compilation checks before committing.
- Never report a test as passed or complete without concrete execution logs.

---

## 2. Local Environment Constraints
- **No Local Docker**: Do not start or require Docker for local development. Run all services natively on the host using PowerShell, native PostgreSQL, Java 21 (Maven), and Node 22 (Next.js).
- Protect and preserve existing local environment configurations, worktrees, and credentials.

---

## 3. Branching & Deployment Safety
- Work on a dedicated feature branch with a single comprehensive pull request per phase.
- **Approval Gate**: Stop at founder approval gates. Never auto-merge pull requests or trigger production deployments without explicit founder sign-off.

---

## 4. Authentic Business Data & Zero Inventions
- Never invent service prices, inspection fees, road distances, traffic-aware ETAs, or production payment credentials.
- All pricing, cancellation thresholds, and fees must derive from verified database configurations or platform policies.

---

## 5. Role-Based Access Control & Authentic Sessions
- Strictly enforce server-authenticated roles (`CUSTOMER`, `TECHNICIAN`, `ADMIN`).
- Never expose synthetic dashboards as genuine backend activity.
- Operations that fail or require authentication must present honest error, connection, or sign-in states.

---

## 6. Strict Production Preview Isolation
- In production builds (`process.env.NODE_ENV === "production"`):
  - Preview/dev mode must be strictly disabled (`isDevMode = false`).
  - Query parameters such as `?devPreview=true`, `?preview`, and `?role=ADMIN` must be completely ignored.
  - The "Inspect Visual Fixtures (Dev QA)" button and `<RoleSwitcher />` must never render.
  - Fixture imports and mock datasets must be isolated from the production runtime bundle.
  - Live API connection failures must display honest retry screens, never synthetic preview fallbacks.

---

## 7. Technician Offer Expiry Fail-Closed Safety
- Technician dispatch offer countdowns must fail closed:
  - If the server expiry timestamp is missing, null, undefined, or invalid (`NaN`), the offer must immediately evaluate as expired (`isExpired = true`, `secondsRemaining = 0`).
  - Accept and Decline buttons must be disabled, preventing dispatch acceptance of invalid or unexpired offers.

---

## 8. Financial Separation & Cash Handover
- Customer cash payment to an authorized technician immediately satisfies the customer obligation:
  - Customer outstanding balance becomes ₹0, and a digital receipt acknowledging payment is issued.
  - The technician's physical cash handover to the company remains pending in a separate state until an Operations Admin verifies and reconciles the handover.

---

## 9. UPI Payment Security & Verification
- Real UPI payment generation remains disabled until the founder configures and verifies the official company receiving VPA.
- A customer-entered UTR is unverified evidence pending review, never automatic settlement.
- Only authorized admins or verified gateway webhooks can transition payment records to verified/settled status.

---

## 10. GPS Privacy Boundaries
- Zero technician location streaming or background tracking before departure (`state !== "ENROUTE"`), after arrival, or after booking completion/cancellation.
- Preserve customer and technician privacy across all tracking endpoints and UI components.

---

## 11. Compliant Mapping & Attribution
- All tracking screens must utilize compliant, cost-effective solutions (e.g. Leaflet with OpenStreetMap tiles).
- Explicit attribution (`© OpenStreetMap contributors`) and tile caching/usage policies must be strictly honored. Never introduce unapproved paid map APIs.

---

## 12. Visual Quality Assurance & Multi-Viewport Testing
- All user-facing screens must be responsive and visually inspected across mobile and desktop breakpoints: 320px, 390px, 768px, and 1440px.
- Maintain high contrast, legible typography, polished shimmer loading states, and clear distinction between synthetic fixtures and live authenticated sessions.
