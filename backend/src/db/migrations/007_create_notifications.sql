CREATE TABLE IF NOT EXISTS notifications (
  id                   SERIAL PRIMARY KEY,
  user_id              INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type                 VARCHAR(100) NOT NULL,
  related_activity_id  INT REFERENCES activities(id) ON DELETE SET NULL,
  related_schedule_id  INT REFERENCES scheduled_activities(id) ON DELETE SET NULL,
  message              TEXT NOT NULL,
  is_read              BOOLEAN DEFAULT FALSE,
  batch_date           DATE,
  created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
