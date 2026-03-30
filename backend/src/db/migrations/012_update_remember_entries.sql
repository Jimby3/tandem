-- Migration 012: Ensure remember_entries uses key/value/category columns.
-- The original migration 006 already created these columns, but if an older
-- schema has a JSONB `data` column this migration adds the structured columns
-- as a safe no-op when they already exist.

ALTER TABLE remember_entries ADD COLUMN IF NOT EXISTS key      VARCHAR(255);
ALTER TABLE remember_entries ADD COLUMN IF NOT EXISTS value    TEXT;
ALTER TABLE remember_entries ADD COLUMN IF NOT EXISTS category VARCHAR(100);

-- Add a NOT NULL constraint guard for key/value only if the column is nullable
-- (safe when the table is empty or all rows already have values).
-- We use a DO block so the migration is idempotent.
DO $$
BEGIN
  -- key: set NOT NULL if it is currently nullable.
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'remember_entries'
      AND column_name = 'key'
      AND is_nullable = 'YES'
  ) THEN
    -- Only safe when there are no NULL rows (new installs).
    ALTER TABLE remember_entries ALTER COLUMN key SET NOT NULL;
  END IF;

  -- value: set NOT NULL if it is currently nullable.
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'remember_entries'
      AND column_name = 'value'
      AND is_nullable = 'YES'
  ) THEN
    ALTER TABLE remember_entries ALTER COLUMN value SET NOT NULL;
  END IF;
END $$;
