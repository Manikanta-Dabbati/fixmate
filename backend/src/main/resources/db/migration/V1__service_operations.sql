CREATE TABLE member (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 issuer text NOT NULL, subject text NOT NULL, name text NOT NULL,
 role text NOT NULL CHECK(role IN ('CUSTOMER','TECHNICIAN','ADMIN')),
 UNIQUE(issuer,subject)
);
CREATE TABLE availability (
 technician bigint PRIMARY KEY REFERENCES member,
 service text NOT NULL, wheels integer NOT NULL CHECK(wheels BETWEEN 2 AND 4),
 tube boolean NOT NULL, lat double precision NOT NULL, lon double precision NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE booking (
 id uuid PRIMARY KEY, customer bigint NOT NULL REFERENCES member, service text NOT NULL,
 wheels integer NOT NULL, tyre text NOT NULL, lat double precision NOT NULL, lon double precision NOT NULL,
 address text NOT NULL, issue text NOT NULL, preferred timestamptz,
 state text NOT NULL, technician bigint REFERENCES member, attempted bigint[] NOT NULL DEFAULT '{}',
 expires timestamptz, price integer, tube_price integer, quote integer, quote_note text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_job ON booking(technician) WHERE state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING');
CREATE INDEX customer_history ON booking(customer,created_at DESC);
CREATE INDEX booking_queue ON booking(state,created_at);
CREATE TABLE booking_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, booking uuid NOT NULL REFERENCES booking,
 state text NOT NULL, actor bigint REFERENCES member, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE booking ADD COLUMN rating integer CHECK(rating BETWEEN 1 AND 5);
ALTER TABLE booking ADD COLUMN paid boolean NOT NULL DEFAULT false;
