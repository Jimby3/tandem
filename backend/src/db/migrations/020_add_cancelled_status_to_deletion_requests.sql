ALTER TABLE deletion_requests
  DROP CONSTRAINT IF EXISTS deletion_requests_status_check;

ALTER TABLE deletion_requests
  ADD CONSTRAINT deletion_requests_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled'));
