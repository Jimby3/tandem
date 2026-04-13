DO $$
BEGIN
IF NOT EXISTS (
	SELECT 1
	FROM pg_type t
	JOIN pg_namespace n ON n.oid = t.typnamespace
	WHERE t.typname = 'activity_status' AND n.nspname = 'public'
) THEN
CREATE TYPE activity_status AS ENUM ('scoring', 'ready', 'scheduled', 'done', 'archived');
END IF;
END
$$;

DO $$
BEGIN
IF NOT EXISTS (
	SELECT 1
	FROM pg_type t
	JOIN pg_namespace n ON n.oid = t.typnamespace
	WHERE t.typname = 'effort_level' AND n.nspname = 'public'
) THEN
CREATE TYPE effort_level AS ENUM ('low', 'medium', 'high');
END IF;
END
$$;

DO $$
BEGIN
IF NOT EXISTS (
	SELECT 1
	FROM pg_type t
	JOIN pg_namespace n ON n.oid = t.typnamespace
	WHERE t.typname = 'location_type' AND n.nspname = 'public'
) THEN
CREATE TYPE location_type AS ENUM ('home', 'out');
END IF;
END
$$;

CREATE TABLE IF NOT EXISTS activities (
id BIGSERIAL PRIMARY KEY,
title TEXT NOT NULL,
description TEXT,
effort_level effort_level NOT NULL,
location_type location_type NOT NULL,
status activity_status NOT NULL DEFAULT 'ready',
created_by_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
scheduled_for TIMESTAMPTZ,
completed_at TIMESTAMPTZ,
archived_at TIMESTAMPTZ,
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
CREATE INDEX IF NOT EXISTS idx_activities_created_by_user_id ON activities(created_by_user_id);

CREATE TABLE IF NOT EXISTS tags (
id BIGSERIAL PRIMARY KEY,
name TEXT NOT NULL UNIQUE,
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_tags (
activity_id BIGINT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
tag_id BIGINT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
PRIMARY KEY (activity_id, tag_id)
);

CREATE TABLE IF NOT EXISTS scores (
id BIGSERIAL PRIMARY KEY,
activity_id BIGINT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
score INT NOT NULL CHECK (score BETWEEN 1 AND 10),
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
UNIQUE (activity_id, user_id)
);

CREATE TABLE IF NOT EXISTS deletion_requests (
id BIGSERIAL PRIMARY KEY,
activity_id BIGINT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
requested_by_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
reason TEXT,
status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
UNIQUE (activity_id, requested_by_user_id)
);

CREATE INDEX IF NOT EXISTS idx_deletion_requests_activity_id ON deletion_requests(activity_id);

CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
NEW.updated_at = NOW();
RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_activities_updated_at ON activities;
CREATE TRIGGER set_activities_updated_at
BEFORE UPDATE ON activities
FOR EACH ROW
EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS set_scores_updated_at ON scores;
CREATE TRIGGER set_scores_updated_at
BEFORE UPDATE ON scores
FOR EACH ROW
EXECUTE FUNCTION set_updated_at_timestamp();
