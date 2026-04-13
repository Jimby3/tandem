CREATE TABLE IF NOT EXISTS decision_sessions (
	id BIGSERIAL PRIMARY KEY,
	mode TEXT NOT NULL,
	filters JSONB NOT NULL DEFAULT '{}'::jsonb,
	status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'complete')),
	winner_data JSONB,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS decision_items (
	id BIGSERIAL PRIMARY KEY,
	session_id BIGINT NOT NULL REFERENCES decision_sessions(id) ON DELETE CASCADE,
	mode TEXT NOT NULL,
	item_id BIGINT,
	item_data JSONB NOT NULL,
	round INT NOT NULL DEFAULT 1,
	votes INT NOT NULL DEFAULT 0,
	eliminated BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_decision_items_session ON decision_items(session_id);
CREATE INDEX IF NOT EXISTS idx_decision_items_round ON decision_items(session_id, round, eliminated);
