-- E4 correction. V4 treated every active immediate job (OFFERED/ASSIGNED/ARRIVED/QUOTED/WORKING)
-- as conflicting with an appointment at any time, so a technician working right now could not be
-- booked for a date ten days ahead. An immediate job is a commitment for the technician's present,
-- not for the whole calendar, so it now conflicts only with appointments that start inside the
-- same one-hour proximity band already used for scheduled visits. Anything further ahead is not
-- blocked by work the technician is currently doing; the existing `arrive` guard still refuses to
-- start a second job while one is active, so no two jobs are worked at the same time.
--
-- Still open (needs founder approval, deliberately not encoded here): approved service durations,
-- travel buffers and shift windows. Without a duration there is no way to prove that a job started
-- now will be finished before an appointment a few hours out; the band only bounds how far ahead a
-- job without an end time may block.
--
-- The V4 trigger function is replaced in place, so trigger `booking_technician_capacity` keeps
-- guarding every booking write. It is NOT an independent PostgreSQL-level concurrency guarantee:
-- two concurrent transactions can both read "free" and only the
-- `pg_advisory_xact_lock(736220)` taken by every application writer makes the check-then-write
-- sequence serial. Immediate dispatch, manual assignment, slot reservation, booking creation,
-- reschedule, booking actions and technician removal must keep calling Dispatch.lock() first.
CREATE OR REPLACE FUNCTION fixmate_technician_busy(technician_id bigint, at timestamptz, exclude_booking uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT (at BETWEEN now()-interval '1 hour' AND now()+interval '1 hour' AND EXISTS(
      SELECT 1 FROM booking j
      WHERE j.technician=technician_id AND j.id IS DISTINCT FROM exclude_booking
        AND j.state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING')))
    OR EXISTS(
      SELECT 1 FROM booking v
      WHERE v.technician=technician_id AND v.id IS DISTINCT FROM exclude_booking
        AND v.state='SCHEDULED'
        AND v.preferred BETWEEN at-interval '1 hour' AND at+interval '1 hour');
$$;
