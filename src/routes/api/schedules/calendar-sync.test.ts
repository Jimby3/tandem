import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-schedule-calendar-sync-${Date.now()}`;

const mocks = vi.hoisted(() => ({
	createCalendarEvent: vi.fn(),
	deleteCalendarEvent: vi.fn(),
	emit: vi.fn(),
	sendToPartner: vi.fn()
}));

vi.mock('$lib/server/services/calendar.js', () => ({
	createCalendarEvent: mocks.createCalendarEvent,
	deleteCalendarEvent: mocks.deleteCalendarEvent
}));

vi.mock('$lib/server/socket.js', () => ({
	emit: mocks.emit
}));

vi.mock('$lib/server/push/notifications.js', () => ({
	sendToPartner: mocks.sendToPartner
}));

function isTestLikeDatabaseName(name: string) {
	return /^(?:test(?:[-_.].*)?|.*[-_.]test(?:[-_.].*)?)$/i.test(name);
}

function assertSafeDbTarget(urlString: string) {
	const url = new URL(urlString);
	const hostname = url.hostname.toLowerCase();
	const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();
	const safeHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
	const allowDestructiveDbTests = process.env.ALLOW_DESTRUCTIVE_DB_TESTS === 'true';

	if (!safeHosts.has(hostname)) {
		throw new Error(`Unsafe DATABASE_URL host for calendar sync tests: ${url.hostname}`);
	}

	if (databaseName === 'tandem' && !allowDestructiveDbTests) {
		throw new Error(
			'Unsafe DATABASE_URL database for calendar sync tests: tandem requires ALLOW_DESTRUCTIVE_DB_TESTS=true'
		);
	}

	if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
		throw new Error(`Unsafe DATABASE_URL database for calendar sync tests: ${databaseName}`);
	}
}

describe('calendar sync test safety guard', () => {
	it('requires ALLOW_DESTRUCTIVE_DB_TESTS=true when DATABASE_URL points at tandem', () => {
		const previous = process.env.ALLOW_DESTRUCTIVE_DB_TESTS;
		delete process.env.ALLOW_DESTRUCTIVE_DB_TESTS;
		try {
			expect(() => assertSafeDbTarget('postgresql://localhost:5432/tandem')).toThrow(
				'ALLOW_DESTRUCTIVE_DB_TESTS=true'
			);
		} finally {
			if (previous === undefined) {
				delete process.env.ALLOW_DESTRUCTIVE_DB_TESTS;
			} else {
				process.env.ALLOW_DESTRUCTIVE_DB_TESTS = previous;
			}
		}
	});
});

if (!databaseUrl) {
	describe.skip('schedule calendar sync route', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { runMigrations }] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('$lib/server/db/migrate.js')
	]);
	const { PUT } = await import('./[id]/+server.js');
	const safeDatabaseUrl = databaseUrl;

	let proposerId = 0;
	let partnerId = 0;
	let activityId = 0;

	async function cleanupTestData() {
		assertSafeDbTarget(safeDatabaseUrl);
		await query(
			`DELETE FROM schedules
			 WHERE activity_id IN (
				SELECT id
				FROM activities
				WHERE title LIKE $1
			 )`,
			[`${TEST_PREFIX}%`]
		);
		await query('DELETE FROM activities WHERE title LIKE $1', [`${TEST_PREFIX}%`]);
		await query('DELETE FROM users WHERE username LIKE $1', [`${TEST_PREFIX}%`]);
	}

	async function createUser(username: string) {
		const result = await query<{ id: number | string }>(
			`INSERT INTO users (username, pin_hash)
			 VALUES ($1, 'hash')
			 RETURNING id`,
			[username]
		);
		return Number(result.rows[0]?.id);
	}

	beforeAll(async () => {
		assertSafeDbTarget(safeDatabaseUrl);
		await runMigrations();
		await cleanupTestData();

		proposerId = await createUser(`${TEST_PREFIX}-proposer`);
		partnerId = await createUser(`${TEST_PREFIX}-partner`);
		const activityResult = await query<{ id: number | string }>(
			`INSERT INTO activities (
				title,
				effort_level,
				location_type,
				duration_minutes,
				status,
				created_by_user_id
			)
			VALUES ($1, 'medium', 'home', 60, 'ready', $2)
			RETURNING id`,
			[`${TEST_PREFIX}-activity`, partnerId]
		);
		activityId = Number(activityResult.rows[0]?.id);
	});

	beforeEach(async () => {
		mocks.createCalendarEvent.mockReset();
		mocks.deleteCalendarEvent.mockReset();
		mocks.emit.mockReset();
		mocks.sendToPartner.mockReset();

		await query('DELETE FROM schedules WHERE activity_id = $1', [activityId]);
	});

	afterAll(async () => {
		await cleanupTestData();
	});

	describe('schedule calendar sync route', () => {
		it('writes and then deletes calendar events using real schema columns', async () => {
			mocks.createCalendarEvent.mockResolvedValueOnce('evt-proposer').mockResolvedValueOnce('evt-partner');
			mocks.deleteCalendarEvent.mockResolvedValue(undefined);
			mocks.sendToPartner.mockResolvedValue(undefined);

			const scheduleResult = await query<{ id: number | string }>(
				`INSERT INTO schedules (activity_id, proposed_by, proposed_time, status)
				 VALUES ($1, $2, $3, 'pending')
				 RETURNING id`,
				[activityId, proposerId, new Date(Date.now() + 60 * 60 * 1000)]
			);
			const scheduleId = Number(scheduleResult.rows[0]?.id);

			const acceptResponse = await PUT({
				locals: { user: { id: partnerId, username: `${TEST_PREFIX}-partner` } },
				params: { id: String(scheduleId) },
				request: new Request(`http://localhost/api/schedules/${scheduleId}`, {
					method: 'PUT',
					body: JSON.stringify({ action: 'accept' })
				})
			} as never);

			expect(acceptResponse.status).toBe(200);
			expect(mocks.createCalendarEvent).toHaveBeenCalledWith(proposerId, expect.any(Object));
			expect(mocks.createCalendarEvent).toHaveBeenCalledWith(partnerId, expect.any(Object));

			const acceptedSchedule = await query<{
				status: string;
				proposer_calendar_event_id: string | null;
				partner_calendar_event_id: string | null;
			}>(
				`SELECT status, proposer_calendar_event_id, partner_calendar_event_id
				 FROM schedules
				 WHERE id = $1`,
				[scheduleId]
			);
			expect(acceptedSchedule.rows[0]).toEqual({
				status: 'accepted',
				proposer_calendar_event_id: 'evt-proposer',
				partner_calendar_event_id: 'evt-partner'
			});

			const cancelResponse = await PUT({
				locals: { user: { id: partnerId, username: `${TEST_PREFIX}-partner` } },
				params: { id: String(scheduleId) },
				request: new Request(`http://localhost/api/schedules/${scheduleId}`, {
					method: 'PUT',
					body: JSON.stringify({ action: 'cancel' })
				})
			} as never);

			expect(cancelResponse.status).toBe(200);
			expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(proposerId, 'evt-proposer');
			expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(partnerId, 'evt-partner');
		});
	});
}
