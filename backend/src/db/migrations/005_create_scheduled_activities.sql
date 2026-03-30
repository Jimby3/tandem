CREATE TABLE IF NOT EXISTS scheduled_activities (
  id                   SERIAL PRIMARY KEY,
  activity_id          INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  proposed_by_user_id  INT NOT NULL REFERENCES users(id),
  proposed_time        TIMESTAMP NOT NULL,
  end_time             TIMESTAMP,
  confirmed_by_user_id INT REFERENCES users(id),
  confirmed_at         TIMESTAMP,
  status               VARCHAR(20) DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Confirmed', 'Done', 'Cancelled')
  ),
  calendar_event_id    VARCHAR(255),
  created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
