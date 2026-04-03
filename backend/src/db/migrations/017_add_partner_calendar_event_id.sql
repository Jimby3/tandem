-- Add separate calendar event IDs for both partners
-- proposer_calendar_event_id stores the Google Calendar event ID for the user who proposed
-- partner_calendar_event_id stores the Google Calendar event ID for the confirming partner

ALTER TABLE scheduled_activities
  ADD COLUMN IF NOT EXISTS proposer_calendar_event_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS partner_calendar_event_id VARCHAR(255);

-- Migrate existing calendar_event_id to proposer_calendar_event_id
UPDATE scheduled_activities
SET proposer_calendar_event_id = calendar_event_id
WHERE calendar_event_id IS NOT NULL;

-- Drop old column
ALTER TABLE scheduled_activities
  DROP COLUMN IF EXISTS calendar_event_id;
