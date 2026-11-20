-- Fixmate Phase 3: Technician Operations, Live GPS Tracking & Customer Recovery

-- 1. Extend booking with journey lifecycle, delay status, and cancellation reason.
ALTER TABLE booking ADD COLUMN IF NOT EXISTS departed_at timestamptz;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS arrived_at timestamptz;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS delay_alerted boolean NOT NULL DEFAULT false;
ALTER TABLE booking ADD COLUMN IF NOT EXISTS cancel_reason text;

-- 2. Location history for active ENROUTE journey tracking.
CREATE TABLE IF NOT EXISTS technician_location (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking uuid NOT NULL REFERENCES booking(id) ON DELETE CASCADE,
    technician bigint NOT NULL REFERENCES member(id) ON DELETE CASCADE,
    lat double precision NOT NULL,
    lon double precision NOT NULL,
    accuracy double precision,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_technician_location_booking_time
    ON technician_location(booking, recorded_at DESC);

-- 3. Operational configuration for delay detection and tracking freshness.
INSERT INTO fixmate_operation_config (config_key, config_value, description) VALUES
    ('delay_departure_minutes', '30', 'Operational threshold: minutes past scheduled start or assignment without departure'),
    ('delay_arrival_minutes', '45', 'Operational threshold: minutes enroute without arrival'),
    ('tracking_stale_seconds', '90', 'Threshold in seconds after which journey location is marked stale')
ON CONFLICT (config_key) DO UPDATE SET config_value = excluded.config_value;

-- 4. Update capacity trigger to recognize ENROUTE state.
CREATE OR REPLACE FUNCTION fixmate_guard_technician_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.technician IS NULL
     OR NEW.state NOT IN ('SCHEDULED','OFFERED','ASSIGNED','ENROUTE','ARRIVED','QUOTED','WORKING') THEN
    RETURN NEW;
  END IF;
  IF fixmate_technician_busy(NEW.technician, COALESCE(NEW.preferred, now()), NEW.id) THEN
    RAISE EXCEPTION 'technician % is already committed near %', NEW.technician,
      COALESCE(NEW.preferred, now()) USING ERRCODE='exclusion_violation';
  END IF;
  RETURN NEW;
END $$;

-- 5. Update technician busy function to recognize ENROUTE state.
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
        AND j.state IN ('OFFERED','ASSIGNED','ENROUTE','ARRIVED','QUOTED','WORKING')
        AND j.preferred IS NULL))
    OR EXISTS(
      SELECT 1 FROM booking v
      WHERE v.technician=technician_id AND v.id IS DISTINCT FROM exclude_booking
        AND v.state IN ('SCHEDULED','OFFERED','ASSIGNED','ENROUTE') AND v.preferred IS NOT NULL
        AND at < v.preferred + fixmate_service_duration(v.service) + v_buffer
        AND at + fixmate_service_duration(COALESCE(
              (SELECT service FROM booking WHERE id=exclude_booking),
              v.service)) + v_buffer > v.preferred);
END;
$$;

-- 6. Update single active job index to include ENROUTE for immediate commitments.
DROP INDEX IF EXISTS one_active_job;
CREATE UNIQUE INDEX one_active_job ON booking(technician)
WHERE preferred IS NULL AND state IN ('OFFERED','ASSIGNED','ENROUTE','ARRIVED','QUOTED','WORKING');
