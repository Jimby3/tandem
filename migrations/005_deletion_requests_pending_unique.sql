-- Keep the earliest pending request per activity before enforcing uniqueness.
WITH ranked_pending_requests AS (
	SELECT
		id,
		ROW_NUMBER() OVER (
			PARTITION BY activity_id
			ORDER BY created_at ASC, id ASC
		) AS rank
	FROM deletion_requests
	WHERE status = 'pending'
)
DELETE FROM deletion_requests dr
USING ranked_pending_requests rpr
WHERE dr.id = rpr.id
	AND rpr.rank > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_deletion_requests_pending_activity
ON deletion_requests(activity_id)
WHERE status = 'pending';
