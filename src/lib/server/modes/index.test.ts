import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activity, DecisionItem } from '$lib/types';

const mocks = vi.hoisted(() => ({
	getActivities: vi.fn(),
	fetchPlexLibrary: vi.fn()
}));

vi.mock('$lib/server/services/activities.js', () => ({
	getActivities: mocks.getActivities
}));

vi.mock('$lib/server/services/plex.js', () => ({
	fetchPlexLibrary: mocks.fetchPlexLibrary
}));

function buildActivity(overrides: Partial<Activity> = {}): Activity {
	const now = new Date('2026-01-01T00:00:00.000Z');

	return {
		id: 1,
		title: 'Hike',
		description: 'Take a long walk',
		effort_level: 'medium',
		location_type: 'out',
		status: 'ready',
		created_by: 1,
		duration_minutes: 120,
		photo_url: 'https://example.com/hike.jpg',
		scheduled_for: null,
		completed_at: null,
		archived_at: null,
		created_at: now,
		updated_at: now,
		tags: ['outdoors'],
		avg_score: 7.5,
		score_count: 4,
		my_score: null,
		partner_score: null,
		...overrides
	};
}

describe('decision mode implementations', () => {
	beforeEach(() => {
		vi.resetModules();
		mocks.getActivities.mockReset();
		mocks.fetchPlexLibrary.mockReset();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('activitiesMode fetches ready activities, defaults user_id, and maps decision items', async () => {
		mocks.getActivities.mockResolvedValue([
			buildActivity({
				id: 42,
				title: 'Board Game Night',
				description: 'Play Catan',
				effort_level: 'low',
				location_type: 'home',
				duration_minutes: 90,
				photo_url: null,
				avg_score: 8.25,
				tags: ['games', 'fun']
			}),
			buildActivity({
				id: 43,
				title: 'Should Be Filtered Out',
				created_by: 2
			})
		]);

		const { activitiesMode } = await import('./activitiesMode.js');
		const items = await activitiesMode.fetchItems({});

		expect(activitiesMode.type).toBe('activities');
		expect(activitiesMode.label).toBe('Pick an Activity');
		expect(mocks.getActivities).toHaveBeenCalledWith({ status: 'ready' });
		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({
			mode: 'activities',
			item_id: 42,
			round: 1,
			votes: 0,
			eliminated: false,
			item_data: {
				id: 42,
				title: 'Board Game Night',
				description: 'Play Catan',
				effort_level: 'low',
				location_type: 'home',
				duration_minutes: 90,
				photo_url: null,
				avg_score: 8.25,
				tags: ['games', 'fun']
			}
		});
		expect(items[0]?.item_data).not.toHaveProperty('status');
	});

	it('activitiesMode uses provided user_id and logs winner title', async () => {
		mocks.getActivities.mockResolvedValue([
			buildActivity({ id: 50, title: 'For user 7', created_by: 7 }),
			buildActivity({ id: 51, title: 'For user 1', created_by: 1 })
		]);
		const consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
		const { activitiesMode } = await import('./activitiesMode.js');

		const items = await activitiesMode.fetchItems({ user_id: '7' });
		expect(mocks.getActivities).toHaveBeenCalledWith({ status: 'ready' });
		expect(items).toHaveLength(1);
		expect(items[0]?.item_id).toBe(50);

		const winner: DecisionItem = {
			id: 5,
			session_id: 10,
			mode: 'activities',
			item_id: 42,
			item_data: { title: 'Board Game Night' },
			round: 2,
			votes: 0,
			eliminated: false
		};
		await activitiesMode.onWinner(winner);

		expect(consoleInfoSpy).toHaveBeenCalledWith('Activities winner: Board Game Night');
	});

	it('activitiesMode falls back to default user_id when provided value is not strictly numeric', async () => {
		mocks.getActivities.mockResolvedValue([
			buildActivity({ id: 61, created_by: 1 }),
			buildActivity({ id: 62, created_by: 7 })
		]);
		const { activitiesMode } = await import('./activitiesMode.js');

		const items = await activitiesMode.fetchItems({ user_id: '7abc' });

		expect(items).toHaveLength(1);
		expect(items[0]?.item_id).toBe(61);
	});

	it('watchMode returns Plex items and logs winner title', async () => {
		const plexItems = [
			{
				mode: 'watch',
				item_id: null,
				item_data: { title: 'Dune' },
				round: 1,
				votes: 0,
				eliminated: false
			}
		];
		mocks.fetchPlexLibrary.mockResolvedValue(plexItems);
		const consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);

		const { watchMode } = await import('./watchMode.js');
		const items = await watchMode.fetchItems({});

		expect(watchMode.type).toBe('watch');
		expect(watchMode.label).toBe('Watch Together');
		expect(mocks.fetchPlexLibrary).toHaveBeenCalledTimes(1);
		expect(items).toEqual(plexItems);

		const winner: DecisionItem = {
			id: 8,
			session_id: 11,
			mode: 'watch',
			item_id: null,
			item_data: { title: 'Dune' },
			round: 1,
			votes: 2,
			eliminated: false
		};
		await watchMode.onWinner(winner);

		expect(consoleInfoSpy).toHaveBeenCalledWith('Watch winner: Dune');
	});

	it('mode registry exposes activities/watch modes and rejects unknown modes', async () => {
		const { activitiesMode } = await import('./activitiesMode.js');
		const { watchMode } = await import('./watchMode.js');
		const { getMode, listModes, modeRegistry } = await import('./index.js');

		expect(modeRegistry).toMatchObject({
			activities: activitiesMode,
			watch: watchMode
		});
		expect(getMode('activities')).toBe(activitiesMode);
		expect(getMode('watch')).toBe(watchMode);
		expect(() => getMode('unknown')).toThrow('Unknown decision mode: unknown');
		expect(listModes()).toEqual([activitiesMode, watchMode]);
	});
});
