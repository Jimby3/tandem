CREATE TABLE IF NOT EXISTS tags (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  is_predefined BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tags_name ON tags(name);

INSERT INTO tags (name, is_predefined) VALUES
  ('Low Energy',    TRUE),
  ('Medium Energy', TRUE),
  ('High Energy',   TRUE),
  ('Low Effort',    TRUE),
  ('Medium Effort', TRUE),
  ('High Effort',   TRUE),
  ('Home',          TRUE),
  ('Outdoor',       TRUE),
  ('Indoor',        TRUE),
  ('Just Us',       TRUE),
  ('Social',        TRUE),
  ('Romantic',      TRUE),
  ('Adventure',     TRUE),
  ('Spontaneous',   TRUE),
  ('Creative',      TRUE),
  ('Physical',      TRUE),
  ('Relaxing',      TRUE),
  ('Educational',   TRUE),
  ('Competitive',   TRUE),
  ('Food/Cooking',  TRUE)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS activity_tags (
  activity_id INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  tag_id      INT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (activity_id, tag_id)
);
