-- Add timezone column to users table for calendar timezone support
ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN users.timezone IS 'User timezone for calendar event display (IANA format, e.g., America/New_York)';
