CREATE TABLE IF NOT EXISTS remember_entries (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key        VARCHAR(255) NOT NULL,
  value      TEXT NOT NULL,
  category   VARCHAR(100),
  privacy    VARCHAR(20) DEFAULT 'Shared' CHECK (privacy IN ('Shared', 'Private')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_remember_entries_user_id  ON remember_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_remember_entries_category ON remember_entries(category);
