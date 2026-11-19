CREATE TABLE visit_slot (
 id uuid PRIMARY KEY, technician bigint NOT NULL REFERENCES member, service text NOT NULL,
 starts timestamptz NOT NULL, wheels int NOT NULL CHECK(wheels BETWEEN 2 AND 4),
 lat double precision NOT NULL, lon double precision NOT NULL,
 booking uuid UNIQUE REFERENCES booking
);
CREATE INDEX service_times ON visit_slot(service,starts) WHERE booking IS NULL;
