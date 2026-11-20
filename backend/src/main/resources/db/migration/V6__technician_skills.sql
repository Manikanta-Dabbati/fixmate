-- Multi-skill qualification model for company-managed technicians.
-- Replaces single-service availability constraint with admin-approved skills.

CREATE TABLE technician_skill (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    technician bigint NOT NULL REFERENCES member(id) ON DELETE CASCADE,
    service text NOT NULL,
    wheels integer NOT NULL CHECK(wheels BETWEEN 2 AND 4),
    tube boolean NOT NULL DEFAULT false,
    status text NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED','SUSPENDED')),
    approved_by bigint REFERENCES member(id),
    approved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(technician, service)
);

CREATE INDEX idx_technician_skill_tech ON technician_skill(technician, status);
CREATE INDEX idx_technician_skill_approved ON technician_skill(service, status) WHERE status = 'APPROVED';

CREATE TABLE technician_skill_event (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    skill bigint NOT NULL REFERENCES technician_skill(id) ON DELETE CASCADE,
    technician bigint NOT NULL REFERENCES member(id) ON DELETE CASCADE,
    action text NOT NULL,
    actor bigint REFERENCES member(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Backward compatibility: migrate existing historical availability rows as PENDING qualifications.
-- An administrator must review and approve them before the technician qualifies for new dispatch or slots.
-- Existing confirmed bookings remain active and preserved in the booking table.
INSERT INTO technician_skill(technician, service, wheels, tube, status, created_at, updated_at)
SELECT a.technician, a.service, a.wheels, a.tube, 'PENDING', a.updated_at, a.updated_at
FROM availability a
JOIN member m ON m.id = a.technician AND m.role = 'TECHNICIAN'
ON CONFLICT(technician, service) DO NOTHING;
