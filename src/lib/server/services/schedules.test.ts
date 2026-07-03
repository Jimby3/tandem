import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-schedules-service-${Date.now()}`;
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
	describe.skip('schedules service', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { runMigrations }, activitiesService, schedulesService] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('$lib/server/db/migrate.js'),
		import('./activities.js'),
		import('./schedules.js')
	]);

	const { createActivity, getActivity } = activitiesService;
	const {
		acceptSchedule,
		cancelSchedule,
		completeOverdueSchedules,
		declineSchedule,
		getOutgoingSchedules,
		getPendingSchedules,
		getUpcomingSchedule,
		proposeSchedule
	} = schedulesService;
	const safeDatabaseUrl = databaseUrl;

	async function createUser(username: string) {
		const result = await query<{ id: number | string }>(
			`INSERT INTO users (username, pin_hash)
			 VALUES ($1, 'hash')
			 RETURNING id`,
			[username]
		);
		const row = result.rows[0];
		if (!row) {
			throw new Error('Failed to create test user');
		}

		return Number(row.id);
	}

	async function cleanupTestData() {
		assertSafeDestructiveDbTarget(safeDatabaseUrl);
		await query('DELETE FROM activities WHERE title LIKE $1', [`${TEST_PREFIX}%`]);
		await query('DELETE FROM users WHERE username LIKE $1', [`${TEST_PREFIX}%`]);
	}

	beforeAll(async () => {
		await runMigrations();
		await cleanupTestData();
	});

	afterEach(async () => {
		await cleanupTestData();
	});

	describe('schedules service', () => {
		it('proposeSchedule replaces prior pending, declined, and cancelled rows for same activity', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-replace`),
				createUser(`${TEST_PREFIX}-proposer-replace`)
			]);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-replace`,
				effort_level: 'medium',
				location_type: 'home',
				status: 'ready',
				created_by: creatorId
			});

			const now = Date.now();
			const scheduleOne = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(now + 30 * 60 * 1000)
			});
			const scheduleTwo = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(now + 60 * 60 * 1000)
			});
			await declineSchedule(scheduleTwo.id);

			const scheduleThree = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(now + 90 * 60 * 1000)
			});
			await cancelSchedule(scheduleThree.id);

			const scheduleFour = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(now + 120 * 60 * 1000)
			});
			expect(scheduleTwo.id).toBe(scheduleOne.id);
			expect(scheduleThree.id).toBe(scheduleOne.id);
			expect(scheduleFour.id).toBe(scheduleOne.id);

			const rows = await query<{
				id: number | string;
				status: string;
				proposed_by: number | string;
				proposed_time: Date;
			}>(
				`SELECT id, status, proposed_by, proposed_time
				 FROM schedules
				 WHERE activity_id = $1
				 ORDER BY id ASC`,
				[activity.id]
			);
			expect(rows.rows).toHaveLength(1);
			expect(Number(rows.rows[0]?.id)).toBe(scheduleOne.id);
			expect(rows.rows[0]?.status).toBe('pending');
			expect(Number(rows.rows[0]?.proposed_by)).toBe(proposerId);
			expect(rows.rows[0]?.proposed_time.toISOString()).toBe(scheduleFour.proposed_time.toISOString());
		});

		it('proposeSchedule handles concurrent proposals for the same activity atomically', async () => {
			const [creatorId, proposerOneId, proposerTwoId, proposerThreeId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-concurrent`),
				createUser(`${TEST_PREFIX}-proposer-concurrent-1`),
				createUser(`${TEST_PREFIX}-proposer-concurrent-2`),
				createUser(`${TEST_PREFIX}-proposer-concurrent-3`)
			]);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-concurrent`,
				effort_level: 'medium',
				location_type: 'home',
				status: 'ready',
				created_by: creatorId
			});

			const now = Date.now();
			const proposals = await Promise.allSettled([
				proposeSchedule({
					activityId: activity.id,
					proposedBy: proposerOneId,
					proposedTime: new Date(now + 20 * 60 * 1000)
				}),
				proposeSchedule({
					activityId: activity.id,
					proposedBy: proposerTwoId,
					proposedTime: new Date(now + 25 * 60 * 1000)
				}),
				proposeSchedule({
					activityId: activity.id,
					proposedBy: proposerThreeId,
					proposedTime: new Date(now + 30 * 60 * 1000)
				}),
				proposeSchedule({
					activityId: activity.id,
					proposedBy: proposerOneId,
					proposedTime: new Date(now + 35 * 60 * 1000)
				}),
				proposeSchedule({
					activityId: activity.id,
					proposedBy: proposerTwoId,
					proposedTime: new Date(now + 40 * 60 * 1000)
				}),
				proposeSchedule({
					activityId: activity.id,
					proposedBy: proposerThreeId,
					proposedTime: new Date(now + 45 * 60 * 1000)
				})
			]);

			const returnedIds: number[] = [];
			for (const proposal of proposals) {
				expect(proposal.status).toBe('fulfilled');
				if (proposal.status === 'fulfilled') {
					returnedIds.push(proposal.value.id);
				}
			}
			expect(new Set(returnedIds).size).toBe(1);

			const rows = await query<{ id: number | string; status: string }>(
				`SELECT id, status
				 FROM schedules
				 WHERE activity_id = $1`,
				[activity.id]
			);
			expect(rows.rows).toHaveLength(1);
			expect(rows.rows[0]?.status).toBe('pending');
			expect(Number(rows.rows[0]?.id)).toBe(returnedIds[0]);
		});

		it('proposeSchedule rejects new proposals when current schedule is accepted or completed', async () => {
			const [creatorId, proposerId, challengerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-propose-locked`),
				createUser(`${TEST_PREFIX}-proposer-propose-locked`),
				createUser(`${TEST_PREFIX}-challenger-propose-locked`)
			]);
			const [acceptedActivity, completedActivity] = await Promise.all([
				createActivity({
					title: `${TEST_PREFIX}-accepted-locked`,
					effort_level: 'medium',
					location_type: 'home',
					status: 'ready',
					created_by: creatorId
				}),
				createActivity({
					title: `${TEST_PREFIX}-completed-locked`,
					effort_level: 'medium',
					location_type: 'out',
					status: 'ready',
					created_by: creatorId
				})
			]);

			const acceptedSchedule = await proposeSchedule({
				activityId: acceptedActivity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() + 2 * 60 * 60 * 1000)
			});
			await acceptSchedule(acceptedSchedule.id);

			const completedSchedule = await proposeSchedule({
				activityId: completedActivity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() - 2 * 60 * 60 * 1000)
			});
			await acceptSchedule(completedSchedule.id);
			await completeOverdueSchedules();

			await expect(
				proposeSchedule({
					activityId: acceptedActivity.id,
					proposedBy: challengerId,
					proposedTime: new Date(Date.now() + 3 * 60 * 60 * 1000)
				})
			).rejects.toThrow('Cannot propose schedule while existing schedule is accepted or completed');
			await expect(
				proposeSchedule({
					activityId: completedActivity.id,
					proposedBy: challengerId,
					proposedTime: new Date(Date.now() + 4 * 60 * 60 * 1000)
				})
			).rejects.toThrow('Cannot propose schedule while existing schedule is accepted or completed');

			const lockedRows = await query<{ activity_id: number | string; status: string }>(
				`SELECT activity_id, status
				 FROM schedules
				 WHERE activity_id = ANY($1::int[])
				 ORDER BY activity_id ASC`,
				[[acceptedActivity.id, completedActivity.id]]
			);
			expect(lockedRows.rows).toHaveLength(2);
			expect(lockedRows.rows).toEqual(
				expect.arrayContaining([
					{ activity_id: acceptedActivity.id, status: 'accepted' },
					{ activity_id: completedActivity.id, status: 'completed' }
				])
			);
		});

		it('acceptSchedule only transitions pending schedules', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-accept-guard`),
				createUser(`${TEST_PREFIX}-proposer-accept-guard`)
			]);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-accept-guard`,
				effort_level: 'medium',
				location_type: 'home',
				status: 'ready',
				created_by: creatorId
			});
			const schedule = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() + 30 * 60 * 1000)
			});

			expect((await acceptSchedule(schedule.id))?.status).toBe('accepted');
			await expect(acceptSchedule(schedule.id)).resolves.toBeNull();

			const status = await query<{ status: string }>(
				`SELECT status FROM schedules WHERE id = $1`,
				[schedule.id]
			);
			expect(status.rows[0]?.status).toBe('accepted');
			expect((await getActivity(activity.id))?.status).toBe('scheduled');
		});

		it('declineSchedule only transitions pending schedules', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-decline-guard`),
				createUser(`${TEST_PREFIX}-proposer-decline-guard`)
			]);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-decline-guard`,
				effort_level: 'medium',
				location_type: 'home',
				status: 'ready',
				created_by: creatorId
			});
			const schedule = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() + 45 * 60 * 1000)
			});
			await acceptSchedule(schedule.id);

			await expect(declineSchedule(schedule.id)).resolves.toBeNull();

			const status = await query<{ status: string }>(
				`SELECT status FROM schedules WHERE id = $1`,
				[schedule.id]
			);
			expect(status.rows[0]?.status).toBe('accepted');
		});

		it('cancelSchedule only transitions pending or accepted schedules', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-cancel-guard`),
				createUser(`${TEST_PREFIX}-proposer-cancel-guard`)
			]);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-cancel-guard`,
				effort_level: 'medium',
				location_type: 'home',
				status: 'ready',
				created_by: creatorId
			});
			const schedule = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() + 90 * 60 * 1000)
			});
			await declineSchedule(schedule.id);

			await expect(cancelSchedule(schedule.id)).resolves.toBeNull();

			const status = await query<{ status: string }>(
				`SELECT status FROM schedules WHERE id = $1`,
				[schedule.id]
			);
			expect(status.rows[0]?.status).toBe('declined');
			expect((await getActivity(activity.id))?.status).toBe('ready');
		});

		it('acceptSchedule marks accepted, sets activity scheduled, and getUpcomingSchedule returns next future with title', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-upcoming`),
				createUser(`${TEST_PREFIX}-proposer-upcoming`)
			]);
			const [pastActivity, futureActivity] = await Promise.all([
				createActivity({
					title: `${TEST_PREFIX}-past`,
					effort_level: 'low',
					location_type: 'home',
					status: 'ready',
					created_by: creatorId
				}),
				createActivity({
					title: `${TEST_PREFIX}-future`,
					effort_level: 'high',
					location_type: 'out',
					status: 'ready',
					created_by: creatorId
				})
			]);

			const pastTime = new Date(Date.now() - 60 * 60 * 1000);
			const futureTime = new Date(Date.now() + 3 * 60 * 60 * 1000);
			const pastSchedule = await proposeSchedule({
				activityId: pastActivity.id,
				proposedBy: proposerId,
				proposedTime: pastTime
			});
			const futureSchedule = await proposeSchedule({
				activityId: futureActivity.id,
				proposedBy: proposerId,
				proposedTime: futureTime
			});

			await acceptSchedule(pastSchedule.id);
			const acceptedFuture = await acceptSchedule(futureSchedule.id);

			expect(acceptedFuture).toMatchObject({
				id: futureSchedule.id,
				activity_id: futureActivity.id,
				status: 'accepted'
			});
			expect((await getActivity(futureActivity.id))?.status).toBe('scheduled');

			const upcoming = await getUpcomingSchedule();
			expect(upcoming).toMatchObject({
				id: futureSchedule.id,
				activity_id: futureActivity.id,
				activity_title: `${TEST_PREFIX}-future`,
				status: 'accepted'
			});
			expect(upcoming?.proposed_time.toISOString()).toBe(futureTime.toISOString());
		});

		it('cancelSchedule sets schedule cancelled and returns activity to ready', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-cancel`),
				createUser(`${TEST_PREFIX}-proposer-cancel`)
			]);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-cancel`,
				effort_level: 'medium',
				location_type: 'home',
				status: 'ready',
				created_by: creatorId
			});
			const schedule = await proposeSchedule({
				activityId: activity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() + 2 * 60 * 60 * 1000)
			});

			await acceptSchedule(schedule.id);
			const cancelled = await cancelSchedule(schedule.id);

			expect(cancelled).toMatchObject({
				id: schedule.id,
				status: 'cancelled'
			});
			expect((await getActivity(activity.id))?.status).toBe('ready');
		});

		it('getPendingSchedules and getOutgoingSchedules return pending rows with activity title and proposer filters', async () => {
			const [creatorId, meId, partnerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-pending`),
				createUser(`${TEST_PREFIX}-me-pending`),
				createUser(`${TEST_PREFIX}-partner-pending`)
			]);
			const [myActivity, partnerActivity] = await Promise.all([
				createActivity({
					title: `${TEST_PREFIX}-mine`,
					effort_level: 'medium',
					location_type: 'home',
					status: 'ready',
					created_by: creatorId
				}),
				createActivity({
					title: `${TEST_PREFIX}-partner`,
					effort_level: 'medium',
					location_type: 'out',
					status: 'ready',
					created_by: creatorId
				})
			]);

			const mine = await proposeSchedule({
				activityId: myActivity.id,
				proposedBy: meId,
				proposedTime: new Date(Date.now() + 3 * 60 * 60 * 1000)
			});
			const partners = await proposeSchedule({
				activityId: partnerActivity.id,
				proposedBy: partnerId,
				proposedTime: new Date(Date.now() + 4 * 60 * 60 * 1000)
			});

			const pendingForMe = await getPendingSchedules(meId);
			expect(pendingForMe).toHaveLength(1);
			expect(pendingForMe[0]).toMatchObject({
				id: partners.id,
				activity_title: `${TEST_PREFIX}-partner`,
				status: 'pending'
			});

			const outgoingForMe = await getOutgoingSchedules(meId);
			expect(outgoingForMe).toHaveLength(1);
			expect(outgoingForMe[0]).toMatchObject({
				id: mine.id,
				activity_title: `${TEST_PREFIX}-mine`,
				status: 'pending'
			});

			await declineSchedule(partners.id);
			await expect(getPendingSchedules(meId)).resolves.toHaveLength(0);
		});

		it('completeOverdueSchedules marks accepted overdue schedules completed and keeps repeatable activities ready', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-overdue`),
				createUser(`${TEST_PREFIX}-proposer-overdue`)
			]);
			const [overdueActivity, futureActivity] = await Promise.all([
				createActivity({
					title: `${TEST_PREFIX}-overdue`,
					effort_level: 'low',
					location_type: 'home',
					status: 'ready',
					created_by: creatorId
				}),
				createActivity({
					title: `${TEST_PREFIX}-upcoming`,
					effort_level: 'high',
					location_type: 'out',
					status: 'ready',
					created_by: creatorId
				})
			]);

			const overdueSchedule = await proposeSchedule({
				activityId: overdueActivity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() - 15 * 60 * 1000)
			});
			const futureSchedule = await proposeSchedule({
				activityId: futureActivity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() + 5 * 60 * 60 * 1000)
			});
			await acceptSchedule(overdueSchedule.id);
			await acceptSchedule(futureSchedule.id);

			const updatedCount = await completeOverdueSchedules();
			expect(updatedCount).toBe(1);

			const statuses = await query<{ id: number | string; status: string }>(
				`SELECT id, status
				 FROM schedules
				 WHERE id = ANY($1::int[])
				 ORDER BY id ASC`,
				[[overdueSchedule.id, futureSchedule.id]]
			);
			expect(statuses.rows).toEqual([
				{ id: overdueSchedule.id, status: 'completed' },
				{ id: futureSchedule.id, status: 'accepted' }
			]);
			const completedOverdueActivity = await getActivity(overdueActivity.id);
			expect(completedOverdueActivity?.status).toBe('ready');
			expect(completedOverdueActivity?.completed_at).not.toBe(null);
			expect((await getActivity(futureActivity.id))?.status).toBe('scheduled');
		});

		it('completeOverdueSchedules keeps non-repeatable overdue activities done', async () => {
			const [creatorId, proposerId] = await Promise.all([
				createUser(`${TEST_PREFIX}-creator-onetime-overdue`),
				createUser(`${TEST_PREFIX}-proposer-onetime-overdue`)
			]);
			const oneTimeActivity = await createActivity({
				title: `${TEST_PREFIX}-overdue-onetime`,
				effort_level: 'low',
				location_type: 'home',
				status: 'ready',
				is_repeatable: false,
				created_by: creatorId
			});

			const overdueSchedule = await proposeSchedule({
				activityId: oneTimeActivity.id,
				proposedBy: proposerId,
				proposedTime: new Date(Date.now() - 20 * 60 * 1000)
			});
			await acceptSchedule(overdueSchedule.id);

			const updatedCount = await completeOverdueSchedules();
			expect(updatedCount).toBe(1);

			const completedOneTimeActivity = await getActivity(oneTimeActivity.id);
			expect(completedOneTimeActivity?.status).toBe('done');
			expect(completedOneTimeActivity?.completed_at).not.toBe(null);
		});
	});
}
