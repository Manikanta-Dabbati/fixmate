CREATE TABLE IF NOT EXISTS puncture_demo_job (
    id uuid PRIMARY KEY,
    wheels integer NOT NULL,
    tyre text NOT NULL,
    lat double precision NOT NULL,
    lon double precision NOT NULL,
    state text NOT NULL,
    tech integer,
    attempted integer[] NOT NULL DEFAULT '{}',
    expires timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS puncture_demo_active_technician
ON puncture_demo_job(tech) WHERE state IN ('OFFERED','ACCEPTED');
