ALTER TABLE activities
ADD COLUMN IF NOT EXISTS duration_minutes INT;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM pg_constraint
		WHERE conname = 'activities_duration_minutes_non_negative'
			AND connamespace = 'public'::regnamespace
			AND conrelid = 'activities'::regclass
	) THEN
		ALTER TABLE activities
		ADD CONSTRAINT activities_duration_minutes_non_negative
		CHECK (duration_minutes IS NULL OR duration_minutes >= 0);
	END IF;
END
$$;

ALTER TABLE activities
ADD COLUMN IF NOT EXISTS photo_url TEXT;

ALTER TABLE activities
ALTER COLUMN status SET DEFAULT 'scoring';
