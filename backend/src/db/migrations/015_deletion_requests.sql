CREATE TABLE IF NOT EXISTS deletion_requests (
  id                    SERIAL PRIMARY KEY,
  activity_id           INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  requested_by_user_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason                TEXT,
  status                VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (activity_id, requested_by_user_id)
);

CREATE INDEX IF NOT EXISTS idx_deletion_requests_activity_id ON deletion_requests(activity_id);
