import { afterAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const allowDestructiveDbTests = process.env.ALLOW_DESTRUCTIVE_DB_TESTS === 'true';

function isTestLikeDatabaseName(name: string) {
	return /^(?:test(?:[-_.].*)?|.*[-_.]test(?:[-_.].*)?)$/i.test(name);
}

function assertSafeDestructiveDbTarget(urlString: string) {
	const url = new URL(urlString);
	const hostname = url.hostname.toLowerCase();
	const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();
	const safeHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

	if (!safeHosts.has(hostname)) {
		throw new Error(`Unsafe DATABASE_URL host for destructive tests: ${url.hostname}`);
	}

	if (databaseName === 'tandem' && !allowDestructiveDbTests) {
		throw new Error('Unsafe DATABASE_URL database for destructive tests: tandem requires ALLOW_DESTRUCTIVE_DB_TESTS=true');
	}

	if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
		throw new Error(`Unsafe DATABASE_URL database for destructive tests: ${databaseName}`);
	}
}

if (!databaseUrl) {
	describe.skip('runMigrations', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const safeDatabaseUrl = databaseUrl;
	const [{ pool }, { MIGRATION_LOCK_KEY, runMigrations }] = await Promise.all([
		import('./pool.js'),
		import('./migrate.js')
	]);

	afterAll(async () => {
		await pool.end();
	});

	async function resetMigrationState() {
		assertSafeDestructiveDbTarget(safeDatabaseUrl);
		await pool.query('DROP TABLE IF EXISTS notifications CASCADE');
		await pool.query('DROP TABLE IF EXISTS push_subscriptions CASCADE');
		await pool.query('DROP TABLE IF EXISTS schedules CASCADE');
		await pool.query('DROP TABLE IF EXISTS decision_items CASCADE');
		await pool.query('DROP TABLE IF EXISTS decision_sessions CASCADE');
		await pool.query('DROP TABLE IF EXISTS deletion_requests CASCADE');
		await pool.query('DROP TABLE IF EXISTS scores CASCADE');
		await pool.query('DROP TABLE IF EXISTS activity_tags CASCADE');
		await pool.query('DROP TABLE IF EXISTS tags CASCADE');
		await pool.query('DROP TABLE IF EXISTS activities CASCADE');
		await pool.query('DROP TABLE IF EXISTS users CASCADE');
		await pool.query('DROP TYPE IF EXISTS activity_status CASCADE');
		await pool.query('DROP TYPE IF EXISTS effort_level CASCADE');
		await pool.query('DROP TYPE IF EXISTS location_type CASCADE');
		await pool.query('DROP TABLE IF EXISTS _migrations CASCADE');
	}

	describe('runMigrations', () => {
		it('applies the schema migrations and dedups second run', async () => {
			await resetMigrationState();

			await runMigrations();
			let result = await pool.query('SELECT COUNT(*)::int AS count FROM _migrations');
			expect(result.rows[0].count).toBe(11);

			await runMigrations();
			result = await pool.query('SELECT COUNT(*)::int AS count FROM _migrations');
			expect(result.rows[0].count).toBe(11);
		});

		it('_migrations table tracks applied files', async () => {
			await resetMigrationState();

			await runMigrations();
			const result = await pool.query('SELECT filename FROM _migrations ORDER BY filename');
			expect(result.rows).toEqual([
				{ filename: '001_initial.sql' },
				{ filename: '002_users_schema.sql' },
				{ filename: '003_activities.sql' },
				{ filename: '004_activities_plan_compat.sql' },
				{ filename: '005_deletion_requests_pending_unique.sql' },
				{ filename: '006_drop_legacy_deletion_request_unique.sql' },
				{ filename: '007_decision_engine_tables.sql' },
				{ filename: '008_schedules.sql' },
				{ filename: '009_notifications.sql' },
				{ filename: '011_suggestions.sql' },
				{ filename: '012_activity_repeatable.sql' }
			]);
		});

		it('creates notifications schema with expected tables, column, constraints, and indexes', async () => {
			await resetMigrationState();
			await runMigrations();

			const tables = await pool.query(
				`
				SELECT table_name
				FROM information_schema.tables
				WHERE table_schema = 'public'
					AND table_name IN ('notifications', 'push_subscriptions')
				ORDER BY table_name
			`
			);
			expect(tables.rows).toEqual([
				{ table_name: 'notifications' },
				{ table_name: 'push_subscriptions' }
			]);

			const userColumn = await pool.query(
				`
				SELECT column_name, data_type, is_nullable, column_default
				FROM information_schema.columns
				WHERE table_schema = 'public'
					AND table_name = 'users'
					AND column_name = 'notifications_enabled'
			`
			);
			expect(userColumn.rows).toEqual([
				expect.objectContaining({
					column_name: 'notifications_enabled',
					data_type: 'boolean',
					is_nullable: 'NO',
					column_default: expect.stringContaining('true')
				})
			]);

			const endpointUniqueConstraint = await pool.query(
				`
				SELECT pg_get_constraintdef(oid) AS definition
				FROM pg_constraint
				WHERE connamespace = 'public'::regnamespace
					AND conrelid = 'push_subscriptions'::regclass
					AND contype = 'u'
			`
			);
			expect(endpointUniqueConstraint.rows).toEqual([
				expect.objectContaining({
					definition: expect.stringContaining('UNIQUE (endpoint)')
				})
			]);

			const fkColumnTypes = await pool.query(
				`
				SELECT table_name, data_type
				FROM information_schema.columns
				WHERE table_schema = 'public'
					AND column_name = 'user_id'
					AND table_name IN ('notifications', 'push_subscriptions')
				ORDER BY table_name
			`
			);
			expect(fkColumnTypes.rows).toEqual([
				{ table_name: 'notifications', data_type: 'bigint' },
				{ table_name: 'push_subscriptions', data_type: 'bigint' }
			]);

			const indexes = await pool.query(
				`
				SELECT indexname
				FROM pg_indexes
				WHERE schemaname = 'public'
					AND indexname IN ('idx_notifications_user_type', 'idx_push_subscriptions_user')
				ORDER BY indexname
			`
			);
			expect(indexes.rows).toEqual([
				{ indexname: 'idx_notifications_user_type' },
				{ indexname: 'idx_push_subscriptions_user' }
			]);
		});

		it('creates schedules table with expected constraints and indexes', async () => {
			await resetMigrationState();
			await runMigrations();

			const tables = await pool.query(
				`
				SELECT table_name
				FROM information_schema.tables
				WHERE table_schema = 'public'
					AND table_name = 'schedules'
			`
			);
			expect(tables.rows).toEqual([{ table_name: 'schedules' }]);

			const columns = await pool.query(
				`
				SELECT column_name, is_nullable, data_type, column_default
				FROM information_schema.columns
				WHERE table_schema = 'public'
					AND table_name = 'schedules'
				ORDER BY ordinal_position
			`
			);
			expect(columns.rows).toEqual([
				{
					column_name: 'id',
					is_nullable: 'NO',
					data_type: 'integer',
					column_default: "nextval('schedules_id_seq'::regclass)"
				},
				{
					column_name: 'activity_id',
					is_nullable: 'NO',
					data_type: 'integer',
					column_default: null
				},
				{
					column_name: 'proposed_by',
					is_nullable: 'NO',
					data_type: 'integer',
					column_default: null
				},
				{
					column_name: 'proposed_time',
					is_nullable: 'NO',
					data_type: 'timestamp with time zone',
					column_default: null
				},
				{
					column_name: 'status',
					is_nullable: 'NO',
					data_type: 'text',
					column_default: "'pending'::text"
				},
				{
					column_name: 'proposer_calendar_event_id',
					is_nullable: 'YES',
					data_type: 'text',
					column_default: null
				},
				{
					column_name: 'partner_calendar_event_id',
					is_nullable: 'YES',
					data_type: 'text',
					column_default: null
				},
				{
					column_name: 'created_at',
					is_nullable: 'NO',
					data_type: 'timestamp with time zone',
					column_default: 'now()'
				}
			]);

			const constraints = await pool.query(
				`
				SELECT contype, pg_get_constraintdef(oid) AS definition
				FROM pg_constraint
				WHERE connamespace = 'public'::regnamespace
					AND conrelid = 'schedules'::regclass
				ORDER BY contype, definition
			`
			);
			expect(constraints.rows).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						contype: 'f',
						definition: expect.stringContaining(
							'FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						contype: 'f',
						definition: expect.stringContaining('FOREIGN KEY (proposed_by) REFERENCES users(id)')
					}),
					expect.objectContaining({
						contype: 'u',
						definition: expect.stringContaining('UNIQUE (activity_id)')
					}),
					expect.objectContaining({
						contype: 'c',
						definition: expect.stringContaining('status = ANY')
					})
				])
			);

			const indexes = await pool.query(
				`
				SELECT indexname
				FROM pg_indexes
				WHERE schemaname = 'public'
					AND indexname IN ('idx_schedules_status', 'idx_schedules_proposed_time')
				ORDER BY indexname
			`
			);
			expect(indexes.rows).toEqual([
				{ indexname: 'idx_schedules_proposed_time' },
				{ indexname: 'idx_schedules_status' }
			]);

			const acceptedIndex = await pool.query(
				`
				SELECT indexdef
				FROM pg_indexes
				WHERE schemaname = 'public'
					AND indexname = 'idx_schedules_proposed_time'
			`
			);
			expect(acceptedIndex.rows[0]?.indexdef).toContain("WHERE (status = 'accepted'::text)");
		});

		it('creates decision engine tables with expected constraints and indexes', async () => {
			await resetMigrationState();
			await runMigrations();

			const tables = await pool.query(
				`
				SELECT table_name
				FROM information_schema.tables
				WHERE table_schema = 'public'
					AND table_name IN ('decision_sessions', 'decision_items')
				ORDER BY table_name
			`
			);
			expect(tables.rows).toEqual([
				{ table_name: 'decision_items' },
				{ table_name: 'decision_sessions' }
			]);

			const sessionColumns = await pool.query(
				`
				SELECT column_name, is_nullable, data_type, column_default
				FROM information_schema.columns
				WHERE table_schema = 'public'
					AND table_name = 'decision_sessions'
				ORDER BY ordinal_position
			`
			);
			expect(sessionColumns.rows).toEqual([
				{
					column_name: 'id',
					is_nullable: 'NO',
					data_type: 'bigint',
					column_default: "nextval('decision_sessions_id_seq'::regclass)"
				},
				{ column_name: 'mode', is_nullable: 'NO', data_type: 'text', column_default: null },
				{
					column_name: 'filters',
					is_nullable: 'NO',
					data_type: 'jsonb',
					column_default: "'{}'::jsonb"
				},
				{
					column_name: 'status',
					is_nullable: 'NO',
					data_type: 'text',
					column_default: "'active'::text"
				},
				{
					column_name: 'winner_data',
					is_nullable: 'YES',
					data_type: 'jsonb',
					column_default: null
				},
				{
					column_name: 'created_at',
					is_nullable: 'NO',
					data_type: 'timestamp with time zone',
					column_default: 'now()'
				}
			]);

			const itemColumns = await pool.query(
				`
				SELECT column_name, is_nullable, data_type, column_default
				FROM information_schema.columns
				WHERE table_schema = 'public'
					AND table_name = 'decision_items'
				ORDER BY ordinal_position
			`
			);
			expect(itemColumns.rows).toEqual([
				{
					column_name: 'id',
					is_nullable: 'NO',
					data_type: 'bigint',
					column_default: "nextval('decision_items_id_seq'::regclass)"
				},
				{
					column_name: 'session_id',
					is_nullable: 'NO',
					data_type: 'bigint',
					column_default: null
				},
				{ column_name: 'mode', is_nullable: 'NO', data_type: 'text', column_default: null },
				{
					column_name: 'item_id',
					is_nullable: 'YES',
					data_type: 'bigint',
					column_default: null
				},
				{
					column_name: 'item_data',
					is_nullable: 'NO',
					data_type: 'jsonb',
					column_default: null
				},
				{
					column_name: 'round',
					is_nullable: 'NO',
					data_type: 'integer',
					column_default: '1'
				},
				{
					column_name: 'votes',
					is_nullable: 'NO',
					data_type: 'integer',
					column_default: '0'
				},
				{
					column_name: 'eliminated',
					is_nullable: 'NO',
					data_type: 'boolean',
					column_default: 'false'
				}
			]);

			const constraints = await pool.query(
				`
				SELECT conrelid::regclass::text AS table_name, contype, pg_get_constraintdef(oid) AS definition
				FROM pg_constraint
				WHERE connamespace = 'public'::regnamespace
					AND conrelid::regclass::text IN ('decision_sessions', 'decision_items')
				ORDER BY table_name, contype, definition
			`
			);
			expect(constraints.rows).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						table_name: 'decision_items',
						contype: 'f',
						definition: expect.stringContaining(
							'FOREIGN KEY (session_id) REFERENCES decision_sessions(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'decision_sessions',
						contype: 'c',
						definition: expect.stringContaining('status = ANY')
					})
				])
			);

			const indexes = await pool.query(
				`
				SELECT indexname
				FROM pg_indexes
				WHERE schemaname = 'public'
					AND indexname IN (
						'idx_decision_items_session',
						'idx_decision_items_round'
					)
				ORDER BY indexname
			`
			);
			expect(indexes.rows).toEqual([
				{ indexname: 'idx_decision_items_round' },
				{ indexname: 'idx_decision_items_session' }
			]);
		});

		it('creates the users auth and calendar columns', async () => {
			await resetMigrationState();

			await runMigrations();
			const result = await pool.query(
				`
			SELECT column_name, is_nullable, data_type
			FROM information_schema.columns
			WHERE table_name = 'users'
			ORDER BY ordinal_position
		`
			);

			expect(result.rows).toEqual([
				{ column_name: 'id', is_nullable: 'NO', data_type: 'bigint' },
				{ column_name: 'username', is_nullable: 'NO', data_type: 'text' },
				{ column_name: 'created_at', is_nullable: 'NO', data_type: 'timestamp with time zone' },
				{ column_name: 'pin_hash', is_nullable: 'NO', data_type: 'text' },
				{
					column_name: 'google_calendar_token',
					is_nullable: 'YES',
					data_type: 'jsonb'
				},
				{
					column_name: 'notifications_enabled',
					is_nullable: 'NO',
					data_type: 'boolean'
				}
			]);
		});

		it('creates activity schema enums, tables, constraints, defaults, indexes, and updated_at triggers', async () => {
			await resetMigrationState();

			await runMigrations();

			const enums = await pool.query(
				`
			SELECT n.nspname AS schema_name, t.typname, e.enumlabel
			FROM pg_type t
			JOIN pg_namespace n ON n.oid = t.typnamespace
			JOIN pg_enum e ON e.enumtypid = t.oid
			WHERE n.nspname = 'public'
				AND t.typname IN ('activity_status', 'effort_level', 'location_type')
			ORDER BY t.typname, e.enumsortorder, e.enumlabel
		`
			);
			expect(enums.rows).toEqual([
				{ schema_name: 'public', typname: 'activity_status', enumlabel: 'scoring' },
				{ schema_name: 'public', typname: 'activity_status', enumlabel: 'ready' },
				{ schema_name: 'public', typname: 'activity_status', enumlabel: 'scheduled' },
				{ schema_name: 'public', typname: 'activity_status', enumlabel: 'done' },
				{ schema_name: 'public', typname: 'activity_status', enumlabel: 'archived' },
				{ schema_name: 'public', typname: 'effort_level', enumlabel: 'low' },
				{ schema_name: 'public', typname: 'effort_level', enumlabel: 'medium' },
				{ schema_name: 'public', typname: 'effort_level', enumlabel: 'high' },
				{ schema_name: 'public', typname: 'location_type', enumlabel: 'home' },
				{ schema_name: 'public', typname: 'location_type', enumlabel: 'out' }
			]);

			const tables = await pool.query(
				`
			SELECT table_name
			FROM information_schema.tables
			WHERE table_schema = 'public'
				AND table_name IN ('activities', 'tags', 'activity_tags', 'scores', 'deletion_requests')
			ORDER BY table_name
		`
			);
			expect(tables.rows).toEqual([
				{ table_name: 'activities' },
				{ table_name: 'activity_tags' },
				{ table_name: 'deletion_requests' },
				{ table_name: 'scores' },
				{ table_name: 'tags' }
			]);

			const trigger = await pool.query(
				`
			SELECT c.relname AS table_name, tg.tgname, p.proname
			FROM pg_trigger tg
			JOIN pg_class c ON c.oid = tg.tgrelid
			JOIN pg_proc p ON p.oid = tg.tgfoid
			WHERE c.relname IN ('activities', 'scores')
				AND NOT tg.tgisinternal
			ORDER BY c.relname, tg.tgname
		`
			);
			expect(trigger.rows).toEqual([
				{
					table_name: 'activities',
					tgname: 'set_activities_updated_at',
					proname: 'set_updated_at_timestamp'
				},
				{
					table_name: 'scores',
					tgname: 'set_scores_updated_at',
					proname: 'set_updated_at_timestamp'
				}
			]);

			const defaults = await pool.query(
				`
			SELECT table_name, column_name, column_default
			FROM information_schema.columns
			WHERE table_schema = 'public'
				AND (
					(table_name = 'activities' AND column_name IN ('status', 'created_at', 'updated_at'))
					OR (table_name = 'scores' AND column_name IN ('created_at', 'updated_at'))
					OR (table_name = 'deletion_requests' AND column_name IN ('status', 'created_at'))
				)
			ORDER BY table_name, column_name
		`
			);

			const defaultsByKey = Object.fromEntries(
				defaults.rows.map((row) => [`${row.table_name}.${row.column_name}`, row.column_default as string])
			);
			expect(defaultsByKey['activities.status']).toContain('scoring');
			expect(defaultsByKey['activities.created_at']).toContain('now()');
			expect(defaultsByKey['activities.updated_at']).toContain('now()');
			expect(defaultsByKey['scores.created_at']).toContain('now()');
			expect(defaultsByKey['scores.updated_at']).toContain('now()');
			expect(defaultsByKey['deletion_requests.status']).toContain('pending');
			expect(defaultsByKey['deletion_requests.created_at']).toContain('now()');

			const activityColumns = await pool.query(
				`
			SELECT column_name
			FROM information_schema.columns
			WHERE table_schema = 'public'
				AND table_name = 'activities'
				AND column_name IN ('duration_minutes', 'photo_url')
			ORDER BY column_name
		`
			);
			expect(activityColumns.rows).toEqual([
				{ column_name: 'duration_minutes' },
				{ column_name: 'photo_url' }
			]);

			const indexes = await pool.query(
				`
			SELECT indexname
			FROM pg_indexes
			WHERE schemaname = 'public'
				AND indexname IN (
					'idx_activities_status',
					'idx_activities_created_by_user_id',
					'idx_deletion_requests_activity_id',
					'idx_deletion_requests_pending_activity'
				)
			ORDER BY indexname
		`
			);
			expect(indexes.rows).toEqual([
				{ indexname: 'idx_activities_created_by_user_id' },
				{ indexname: 'idx_activities_status' },
				{ indexname: 'idx_deletion_requests_activity_id' },
				{ indexname: 'idx_deletion_requests_pending_activity' }
			]);

			const pendingUniqueIndex = await pool.query(
				`
			SELECT indexdef
			FROM pg_indexes
			WHERE schemaname = 'public'
				AND indexname = 'idx_deletion_requests_pending_activity'
		`
			);
			expect(pendingUniqueIndex.rows[0]?.indexdef).toContain('CREATE UNIQUE INDEX');
			expect(pendingUniqueIndex.rows[0]?.indexdef).toContain("WHERE (status = 'pending'::text)");

			const constraints = await pool.query(
				`
			SELECT conrelid::regclass::text AS table_name, contype, pg_get_constraintdef(oid) AS definition
			FROM pg_constraint
			WHERE connamespace = 'public'::regnamespace
				AND conrelid::regclass::text IN ('activities', 'activity_tags', 'scores', 'deletion_requests', 'tags')
				AND contype IN ('f', 'u', 'c')
			ORDER BY table_name, contype, definition
		`
			);

			const foreignKeys = constraints.rows.filter((row) => row.contype === 'f');
			expect(foreignKeys).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						table_name: 'activities',
						definition: expect.stringContaining(
							'FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'activity_tags',
						definition: expect.stringContaining(
							'FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'activity_tags',
						definition: expect.stringContaining(
							'FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'scores',
						definition: expect.stringContaining(
							'FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'scores',
						definition: expect.stringContaining(
							'FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'deletion_requests',
						definition: expect.stringContaining(
							'FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE'
						)
					}),
					expect.objectContaining({
						table_name: 'deletion_requests',
						definition: expect.stringContaining(
							'FOREIGN KEY (requested_by_user_id) REFERENCES users(id) ON DELETE CASCADE'
						)
					})
				])
			);

			const uniqueConstraints = constraints.rows.filter((row) => row.contype === 'u');
			expect(uniqueConstraints).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						table_name: 'tags',
						definition: expect.stringContaining('UNIQUE (name)')
					}),
					expect.objectContaining({
						table_name: 'scores',
						definition: expect.stringContaining('UNIQUE (activity_id, user_id)')
					})
				])
			);
			expect(uniqueConstraints).not.toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						table_name: 'deletion_requests',
						definition: expect.stringContaining('UNIQUE (activity_id, requested_by_user_id)')
					})
				])
			);

			const checkConstraints = constraints.rows.filter((row) => row.contype === 'c');
			expect(checkConstraints).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						table_name: 'scores',
						definition: expect.stringContaining('score >= 1')
					}),
					expect.objectContaining({
						table_name: 'scores',
						definition: expect.stringContaining('score <= 10')
					}),
					expect.objectContaining({
						table_name: 'deletion_requests',
						definition: expect.stringContaining('status = ANY')
					})
				])
			);
		});

		it('upgrades an existing users table without pin_hash', async () => {
			await resetMigrationState();

			await pool.query(`
			CREATE TABLE users (
				id BIGSERIAL PRIMARY KEY,
				username TEXT NOT NULL UNIQUE,
				created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
			)
		`);
			await pool.query(`
			CREATE TABLE _migrations (
				filename TEXT PRIMARY KEY,
				applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
			)
		`);
			await pool.query(`INSERT INTO users (username) VALUES ('legacy-user')`);
			await pool.query(`INSERT INTO _migrations (filename) VALUES ('001_initial.sql')`);

			await runMigrations();

			const result = await pool.query(
				`
			SELECT column_name, is_nullable, data_type
			FROM information_schema.columns
			WHERE table_name = 'users'
			ORDER BY ordinal_position
		`
			);

			expect(result.rows).toEqual([
				{ column_name: 'id', is_nullable: 'NO', data_type: 'bigint' },
				{ column_name: 'username', is_nullable: 'NO', data_type: 'text' },
				{ column_name: 'created_at', is_nullable: 'NO', data_type: 'timestamp with time zone' },
				{ column_name: 'pin_hash', is_nullable: 'NO', data_type: 'text' },
				{
					column_name: 'google_calendar_token',
					is_nullable: 'YES',
					data_type: 'jsonb'
				},
				{
					column_name: 'notifications_enabled',
					is_nullable: 'NO',
					data_type: 'boolean'
				}
			]);

			const legacyUser = await pool.query(
				`SELECT username, pin_hash, google_calendar_token, notifications_enabled FROM users WHERE username = 'legacy-user'`
			);
			expect(legacyUser.rows[0]).toEqual({
				username: 'legacy-user',
				pin_hash: '',
				google_calendar_token: null,
				notifications_enabled: true
			});
		});

		it('waits for the migration advisory lock', async () => {
			await resetMigrationState();

			const lockClient = await pool.connect();
			try {
				await lockClient.query('SELECT pg_advisory_lock($1, $2)', MIGRATION_LOCK_KEY);

				let settled = false;
				const migrationPromise = runMigrations().finally(() => {
					settled = true;
				});

				await new Promise((resolve) => setTimeout(resolve, 200));
				expect(settled).toBe(false);

				await lockClient.query('SELECT pg_advisory_unlock($1, $2)', MIGRATION_LOCK_KEY);
				await migrationPromise;
			} finally {
				lockClient.release();
			}
		});

		it('adds duration_minutes constraint to activities even when same constraint name exists elsewhere', async () => {
			await resetMigrationState();

			await pool.query('DROP TABLE IF EXISTS migration_test_conflict_constraints CASCADE');
			await pool.query(`
				CREATE TABLE migration_test_conflict_constraints (
					duration_minutes INT,
					CONSTRAINT activities_duration_minutes_non_negative
						CHECK (duration_minutes IS NULL OR duration_minutes >= 0)
				)
			`);
			try {
				await runMigrations();

				const result = await pool.query(
					`
						SELECT 1
						FROM pg_constraint
						WHERE conname = 'activities_duration_minutes_non_negative'
							AND connamespace = 'public'::regnamespace
							AND conrelid = 'activities'::regclass
					`
				);
				expect(result.rowCount).toBe(1);
			} finally {
				await pool.query('DROP TABLE IF EXISTS migration_test_conflict_constraints CASCADE');
			}
		});
	});
}
