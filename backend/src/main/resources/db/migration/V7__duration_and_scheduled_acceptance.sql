-- Feature C & E: Duration-aware capacity scheduling and scheduled booking acceptance.

CREATE OR REPLACE FUNCTION fixmate_service_duration(service text) RETURNS interval LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE service
    WHEN 'Puncture assistance' THEN interval '60 minutes'
    WHEN 'TV repair' THEN interval '60 minutes'
    WHEN 'AC repair' THEN interval '90 minutes'
    WHEN 'Washing machine repair' THEN interval '90 minutes'
    WHEN 'Vehicle repair' THEN interval '90 minutes'
    ELSE interval '60 minutes'
  END;
$$;

-- Duration-aware technician busy check.
-- Checks active work happening right now and overlapping scheduled/offered commitments
-- including service duration and 30-minute travel buffer.
CREATE OR REPLACE FUNCTION fixmate_technician_busy(technician_id bigint, at timestamptz, exclude_booking uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT (at BETWEEN now() - interval '1 hour' AND now() + interval '1 hour' AND EXISTS(
      SELECT 1 FROM booking j
      WHERE j.technician=technician_id AND j.id IS DISTINCT FROM exclude_booking
        AND j.state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING')
        AND j.preferred IS NULL))
    OR EXISTS(
      SELECT 1 FROM booking v
      WHERE v.technician=technician_id AND v.id IS DISTINCT FROM exclude_booking
        AND v.state IN ('SCHEDULED','OFFERED') AND v.preferred IS NOT NULL
        AND at < v.preferred + fixmate_service_duration(v.service) + interval '30 minutes'
        AND at + fixmate_service_duration(COALESCE(
              (SELECT service FROM booking WHERE id=exclude_booking),
              v.service)) + interval '30 minutes' > v.preferred);
$$;

-- Protect immediate dispatch so only one active immediate job can exist per technician.
-- Future scheduled commitments use calendar conflict checks and slot locks instead.
DROP INDEX IF EXISTS one_active_job;
CREATE UNIQUE INDEX one_active_job ON booking(technician)
WHERE preferred IS NULL AND state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING');
