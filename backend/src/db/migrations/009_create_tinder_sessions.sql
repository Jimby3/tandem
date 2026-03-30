CREATE TABLE IF NOT EXISTS tinder_sessions (
  id                  SERIAL PRIMARY KEY,
  created_by_user_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status              VARCHAR(20) DEFAULT 'Waiting' CHECK (
    status IN ('Waiting', 'Active', 'Complete')
  ),
  filters             JSONB,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tinder_session_activities (
  id           SERIAL PRIMARY KEY,
  session_id   INT NOT NULL REFERENCES tinder_sessions(id) ON DELETE CASCADE,
  activity_id  INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  round        INT,
  user1_vote   VARCHAR(10),
  user2_vote   VARCHAR(10),
  final_score  INT
);

CREATE INDEX IF NOT EXISTS idx_tinder_session_activities_session_id ON tinder_session_activities(session_id);
