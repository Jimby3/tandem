-- Add done-swiping tracking and tournament state to tinder sessions
ALTER TABLE tinder_sessions
  ADD COLUMN IF NOT EXISTS user1_done_swiping BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS user2_done_swiping BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS tournament_state JSONB;

-- Expand status to include Finalists and Tournament phases
ALTER TABLE tinder_sessions DROP CONSTRAINT IF EXISTS tinder_sessions_status_check;
ALTER TABLE tinder_sessions ADD CONSTRAINT tinder_sessions_status_check
  CHECK (status IN ('Waiting', 'Active', 'Finalists', 'Tournament', 'Complete', 'Cancelled'));
