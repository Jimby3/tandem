-- 021_watch_items.sql
CREATE TABLE IF NOT EXISTS watch_items (
  id               SERIAL PRIMARY KEY,
  plex_id          VARCHAR(255) UNIQUE NOT NULL,
  title            VARCHAR(255) NOT NULL,
  type             VARCHAR(20) NOT NULL,
  poster_url       TEXT,
  summary          TEXT,
  genres           TEXT[] DEFAULT '{}',
  duration_minutes INTEGER,
  year             INTEGER,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE tinder_sessions
  ADD COLUMN session_type VARCHAR(20) NOT NULL DEFAULT 'activity';

ALTER TABLE tinder_session_activities
  ADD COLUMN watch_item_id INTEGER REFERENCES watch_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tsa_watch_item_id ON tinder_session_activities(watch_item_id);
