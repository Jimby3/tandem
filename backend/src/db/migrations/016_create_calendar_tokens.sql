-- Calendar OAuth2 token storage for Google Calendar integration
CREATE TABLE IF NOT EXISTS calendar_tokens (
  id            SERIAL PRIMARY KEY,
  user_id       INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider      VARCHAR(20) NOT NULL DEFAULT 'google' CHECK (provider IN ('google')),
  access_token  TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expiry        TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_calendar_tokens_user_id ON calendar_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_calendar_tokens_expiry ON calendar_tokens(expiry);

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_calendar_tokens_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER calendar_tokens_updated_at
  BEFORE UPDATE ON calendar_tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_calendar_tokens_updated_at();
