-- Remove all predefined tags (user-populated only from now on)
DELETE FROM activity_tags WHERE tag_id IN (SELECT id FROM tags WHERE is_predefined = TRUE);
DELETE FROM tags WHERE is_predefined = TRUE;

-- Add 'Out' as a valid location_type value
ALTER TABLE activities DROP CONSTRAINT IF EXISTS activities_location_type_check;
ALTER TABLE activities ADD CONSTRAINT activities_location_type_check
  CHECK (location_type IN ('Home', 'Outdoor', 'Indoor', 'Out'));

-- Add 'Cancelled' as a valid tinder session status
ALTER TABLE tinder_sessions DROP CONSTRAINT IF EXISTS tinder_sessions_status_check;
ALTER TABLE tinder_sessions ADD CONSTRAINT tinder_sessions_status_check
  CHECK (status IN ('Waiting', 'Active', 'Complete', 'Cancelled'));
