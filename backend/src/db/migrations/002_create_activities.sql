CREATE TABLE IF NOT EXISTS activities (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  effort_level VARCHAR(20) NOT NULL CHECK (effort_level IN ('Low', 'Medium', 'High')),
  location_type VARCHAR(20) CHECK (location_type IN ('Home', 'Outdoor', 'Indoor')),
  distance_miles NUMERIC(10, 2),
  duration_minutes INT,
  address VARCHAR(255),
  privacy VARCHAR(20) DEFAULT 'Shared' CHECK (privacy IN ('Shared', 'Private')),
  status VARCHAR(30) DEFAULT 'Idea' CHECK (
    status IN ('Idea', 'ReadyForScoring', 'ReadyForSchedule', 'Scheduled', 'Done', 'Archived')
  ),
  created_by_user_id INT NOT NULL REFERENCES users(id),
  is_repeatable BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
CREATE INDEX IF NOT EXISTS idx_activities_created_by ON activities(created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_activities_created_at ON activities(created_at DESC);
