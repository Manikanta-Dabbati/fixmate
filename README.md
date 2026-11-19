# Fixmate
Fixmate serves Hyderabad customers requesting roadside assistance, vehicle maintenance and household appliance repairs.

## Application
The authenticated service workspace supports customer requests, technician shifts, automatic puncture dispatch, automatic one-hour slot reservations and admin scheduling for other visits, quotes, customer approvals, cancellations, rescheduling, ratings and at-location payment records. The web interface uses Next.js and the API uses Spring Boot and PostgreSQL. Production access uses an OpenID Connect identity provider.

See [deployment and staging verification](DEPLOY.md) for required configuration, startup and operational checks. The production Compose file runs the web application, API, PostgreSQL and HTTPS gateway. Run the PostgreSQL integration suite only with a dedicated test database. See the verify workflow for environment variables.

## Local development
Use Java 21, Maven, Node 22, npm and Docker. From the project root run `docker compose up -d db`. From `frontend/` run `npm ci` and `npm run dev`. Use the production stack for the authenticated workflow or the demo profile below for simulated dispatch.
## Local puncture dispatch demo

Start PostgreSQL using the local setup above. From `backend/` run
`mvn spring-boot:run "-Dspring-boot.run.profiles=demo"`. Start the frontend and open
`/puncture`. Only enable this profile locally. It enables simulated technician controls
without authentication and creates a dedicated demo table in PostgreSQL.

Choose a Hyderabad pickup point, wheel count and tyre type. Demo fees include the visit
and one standard repair. The simulator offers an eligible available technician within
15 km, using approximate straight-line distance and rating as a tie-breaker.
Offers expire after 60 seconds and advance when the request is polled. Accept, decline
or complete using the simulator. Completion releases the technician for another job.
