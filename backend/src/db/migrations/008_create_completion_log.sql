CREATE TABLE IF NOT EXISTS completion_log (
  id           SERIAL PRIMARY KEY,
  activity_id  INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_completion_log_activity_id ON completion_log(activity_id);
