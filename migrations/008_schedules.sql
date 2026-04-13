CREATE TABLE IF NOT EXISTS schedules (
	id SERIAL PRIMARY KEY,
	activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
	proposed_by INTEGER NOT NULL REFERENCES users(id),
	proposed_time TIMESTAMPTZ NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
	proposer_calendar_event_id TEXT,
	partner_calendar_event_id TEXT,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	UNIQUE (activity_id)
);

CREATE INDEX IF NOT EXISTS idx_schedules_status ON schedules(status);
CREATE INDEX IF NOT EXISTS idx_schedules_proposed_time ON schedules(proposed_time) WHERE status = 'accepted';
