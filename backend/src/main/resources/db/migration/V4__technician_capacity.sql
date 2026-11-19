-- One technician can hold at most one immediate commitment at a time and one scheduled
-- visit per existing one-hour proximity window. Immediate dispatch, manual assignment and
-- slot reservation previously each implemented their own subset of this rule.
-- The one-hour window is the existing slot-spacing rule, not a new business policy; approved
-- service durations, travel buffers and shift policies are still open decisions.
CREATE FUNCTION fixmate_technician_busy(technician_id bigint, at timestamptz, exclude_booking uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS(
      SELECT 1 FROM booking j
      WHERE j.technician=technician_id AND j.id IS DISTINCT FROM exclude_booking
        AND j.state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING'))
    OR EXISTS(
      SELECT 1 FROM booking v
      WHERE v.technician=technician_id AND v.id IS DISTINCT FROM exclude_booking
        AND v.state='SCHEDULED'
        AND v.preferred BETWEEN at-interval '1 hour' AND at+interval '1 hour');
$$;

-- Backstop for every write path, including future ones, so a commitment cannot be stored
-- even if an application-level check is bypassed.
CREATE FUNCTION fixmate_guard_technician_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.technician IS NULL
     OR NEW.state NOT IN ('SCHEDULED','OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING') THEN
    RETURN NEW;
  END IF;
  IF fixmate_technician_busy(NEW.technician, COALESCE(NEW.preferred, now()), NEW.id) THEN
    RAISE EXCEPTION 'technician % is already committed near %', NEW.technician,
      COALESCE(NEW.preferred, now()) USING ERRCODE='exclusion_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER booking_technician_capacity
  BEFORE INSERT OR UPDATE ON booking
  FOR EACH ROW EXECUTE FUNCTION fixmate_guard_technician_capacity();
