# Deploy Fixmate
Use a Linux host with Docker Compose, persistent disk, DNS pointing to the host and inbound TCP ports 80 and 443. Run one API instance for this release. Authentication sessions are in process. Restarting the API requires sign-in again.

## Identity and secrets
Register a confidential OpenID Connect web client with an HTTPS issuer. Set its exact redirect URI to https://YOUR_DOMAIN/login/oauth2/code/fixmate. Enable registration for customers and require MFA in the identity provider policy, particularly for staff. Configure account recovery and verify a recovery flow in the provider. Fixmate identifies accounts by issuer and subject. Supply the intended initial admin's exact subject. Customers cannot self-select a staff role.

Set DOMAIN, POSTGRES_PASSWORD, FIXMATE_DB_PASSWORD, OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET and FIXMATE_ADMIN_SUBJECT through a protected deployment environment or an untracked environment file. Use separate random passwords for database administration and the application role. The database initialization script creates the application role on the first start with an empty production volume. Keep the production and demo databases separate.

## Start and verify
Run `docker compose -f compose.production.yml up -d --build`. The edge proxy obtains the domain certificate. The API applies Flyway migrations on startup. Visit /api/v1/health and /workspace. Confirm that an anonymous dashboard request returns 401. Sign in with separate admin, technician and customer identities. Have the technician sign in once, then use Team access to grant the technician role after verifying their identity. Register availability before submitting a nearby roadside request. Test a decline, an expired offer, an approved quote, a cancellation and completion. Verify simultaneous bookings reserve different technicians.

Back up the PostgreSQL database with pg_dump, retain backups off-host and test pg_restore into a separate database before taking paid bookings. Rehearse updates and restore procedures on staging. Production pricing defaults in this release are INR 150, 200 and 250 for standard tubeless two-, three- and four-wheeler repairs, plus INR 50 for tube-type. Confirm business rates before opening bookings. Admins record at-location payments after collection. Travel estimates use straight-line proximity. There is no live routing integration.

## Local demo
The original technician simulator uses the demo profile and /puncture. Production uses /workspace and role-controlled endpoints. Use the production Compose file for deployment.
Technicians can publish one-hour appointments for non-roadside services. Customers can reserve a nearby slot immediately or request a preferred time for admin review.
