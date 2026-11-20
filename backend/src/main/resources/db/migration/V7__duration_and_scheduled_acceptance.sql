-- Feature C & E: Duration-aware capacity scheduling and scheduled booking acceptance.

-- Provisional slot holds for scheduled fallback offers.
ALTER TABLE visit_slot ADD COLUMN IF NOT EXISTS provisional boolean NOT NULL DEFAULT false;

-- Operational configuration table for internal dispatch estimates and capacity planning.
-- Note: These values are internal operational estimates, NOT approved customer guarantees.
CREATE TABLE IF NOT EXISTS fixmate_operation_config (
    config_key text PRIMARY KEY,
    config_value text NOT NULL,
    description text
);

INSERT INTO fixmate_operation_config (config_key, config_value, description) VALUES
    ('buffer_minutes', '30', 'Operational estimate for technician travel buffer (minutes)'),
    ('duration_default_minutes', '60', 'Default service duration operational estimate'),
    ('duration_puncture_minutes', '60', 'Puncture assistance duration estimate'),
    ('duration_tv_minutes', '60', 'TV repair duration estimate'),
    ('duration_ac_minutes', '90', 'AC repair duration estimate'),
    ('duration_washing_machine_minutes', '90', 'Washing machine repair duration estimate'),
    ('duration_vehicle_minutes', '90', 'Vehicle repair duration estimate')
ON CONFLICT (config_key) DO UPDATE SET config_value = excluded.config_value;

-- Operational estimate service duration calculation.
CREATE OR REPLACE FUNCTION fixmate_service_duration(service text) RETURNS interval LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_minutes integer;
  v_key text;
BEGIN
  v_key := CASE service
    WHEN 'Puncture assistance' THEN 'duration_puncture_minutes'
    WHEN 'TV repair' THEN 'duration_tv_minutes'
    WHEN 'AC repair' THEN 'duration_ac_minutes'
    WHEN 'Washing machine repair' THEN 'duration_washing_machine_minutes'
    WHEN 'Vehicle repair' THEN 'duration_vehicle_minutes'
    ELSE 'duration_default_minutes'
  END;

  SELECT config_value::integer INTO v_minutes
  FROM fixmate_operation_config WHERE config_key = v_key;

  IF v_minutes IS NULL THEN
    v_minutes := CASE service
      WHEN 'AC repair' THEN 90
      WHEN 'Washing machine repair' THEN 90
      WHEN 'Vehicle repair' THEN 90
      ELSE 60
    END;
  END IF;

  RETURN make_interval(mins => v_minutes);
END;
$$;

-- Duration-aware technician busy check.
-- Checks active work happening right now and overlapping scheduled/offered commitments
-- including service duration and travel buffer.
CREATE OR REPLACE FUNCTION fixmate_technician_busy(technician_id bigint, at timestamptz, exclude_booking uuid)
RETURNS boolean LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_buffer interval;
  v_buffer_mins integer;
BEGIN
  SELECT config_value::integer INTO v_buffer_mins
  FROM fixmate_operation_config WHERE config_key = 'buffer_minutes';

  v_buffer := make_interval(mins => COALESCE(v_buffer_mins, 30));

  RETURN (at BETWEEN now() - interval '1 hour' AND now() + interval '1 hour' AND EXISTS(
      SELECT 1 FROM booking j
      WHERE j.technician=technician_id AND j.id IS DISTINCT FROM exclude_booking
        AND j.state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING')
        AND j.preferred IS NULL))
    OR EXISTS(
      SELECT 1 FROM booking v
      WHERE v.technician=technician_id AND v.id IS DISTINCT FROM exclude_booking
        AND v.state IN ('SCHEDULED','OFFERED') AND v.preferred IS NOT NULL
        AND at < v.preferred + fixmate_service_duration(v.service) + v_buffer
        AND at + fixmate_service_duration(COALESCE(
              (SELECT service FROM booking WHERE id=exclude_booking),
              v.service)) + v_buffer > v.preferred);
END;
$$;

-- Protect immediate dispatch so only one active immediate job can exist per technician.
-- Future scheduled commitments use calendar conflict checks and slot locks instead.
DROP INDEX IF EXISTS one_active_job;
CREATE UNIQUE INDEX one_active_job ON booking(technician)
WHERE preferred IS NULL AND state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING');
