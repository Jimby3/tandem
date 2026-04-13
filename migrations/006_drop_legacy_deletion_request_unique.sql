DO $$
DECLARE
	constraint_name TEXT;
BEGIN
	FOR constraint_name IN
		SELECT c.conname
		FROM pg_constraint c
		JOIN pg_class t ON t.oid = c.conrelid
		JOIN pg_namespace n ON n.oid = t.relnamespace
		WHERE n.nspname = 'public'
			AND t.relname = 'deletion_requests'
			AND c.contype = 'u'
			AND (
				SELECT ARRAY_AGG(a.attname::TEXT ORDER BY key_pos.ordinality)
				FROM UNNEST(c.conkey) WITH ORDINALITY AS key_pos(attnum, ordinality)
				JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = key_pos.attnum
			) = ARRAY['activity_id', 'requested_by_user_id']
	LOOP
		EXECUTE FORMAT(
			'ALTER TABLE public.deletion_requests DROP CONSTRAINT IF EXISTS %I',
			constraint_name
		);
	END LOOP;
END
$$;
