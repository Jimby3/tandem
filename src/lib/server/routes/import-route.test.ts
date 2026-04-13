import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	connect: vi.fn(),
	clientQuery: vi.fn(),
	release: vi.fn(),
	upsertTags: vi.fn()
}));

vi.mock('$lib/server/db/pool.js', () => ({
	pool: {
		connect: mocks.connect
	}
}));

vi.mock('$lib/server/services/tags.js', () => ({
	upsertTags: mocks.upsertTags
}));

const { POST } = await import('../../../routes/api/import/+server.js');

beforeEach(() => {
	mocks.connect.mockReset();
	mocks.clientQuery.mockReset();
	mocks.release.mockReset();
	mocks.upsertTags.mockReset();

	mocks.connect.mockResolvedValue({
		query: mocks.clientQuery,
		release: mocks.release
	});
});

describe('import route', () => {
	it('POST /api/import returns unauthorized when user is missing', async () => {
		const response = await POST({
			locals: { user: null },
			request: new Request('http://localhost/api/import', {
				method: 'POST',
				body: JSON.stringify({})
			})
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.connect).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('POST /api/import returns 400 for malformed JSON', async () => {
		const response = await POST({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/import', {
				method: 'POST',
				body: '{'
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.connect).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('POST /api/import returns 400 for invalid import payload', async () => {
		const response = await POST({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/import', {
				method: 'POST',
				body: JSON.stringify({ version: 999 })
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.connect).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid import format' });
	});

	it('POST /api/import imports payload transactionally', async () => {
		const payload = {
			version: 1,
			exported_at: new Date().toISOString(),
			activities: [
				{
					id: '5',
					title: 'Picnic',
					description: null,
					effort_level: 'medium',
					location_type: 'out',
					duration_minutes: 60,
					photo_url: null,
					status: 'ready',
					created_by_user_id: '1',
					tags: ['outdoors']
				}
			],
			tags: [{ id: '2', name: 'outdoors' }],
			scores: [{ activity_id: '5', user_id: '2', score: 8 }],
			schedules: [
				{
					id: '7',
					activity_id: '5',
					proposed_by: '1',
					proposed_time: new Date().toISOString(),
					status: 'pending',
					proposer_calendar_event_id: null,
					partner_calendar_event_id: null
				}
			]
		};

		mocks.upsertTags.mockResolvedValue([9]);
		mocks.clientQuery.mockResolvedValue({ rows: [] });

		const response = await POST({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/import', {
				method: 'POST',
				body: JSON.stringify(payload)
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.connect).toHaveBeenCalledTimes(1);
		expect(mocks.clientQuery.mock.calls.some(([text]) => text === 'BEGIN')).toBe(true);
		expect(mocks.clientQuery.mock.calls.some(([text]) => text === 'COMMIT')).toBe(true);
		expect(mocks.upsertTags).toHaveBeenCalledWith(['outdoors'], expect.any(Function));
		const scheduleInsertCall = mocks.clientQuery.mock.calls.find(([text]) =>
			text.startsWith('INSERT INTO schedules')
		);
		expect(scheduleInsertCall?.[0]).toContain('ON CONFLICT (activity_id)');
		expect(mocks.release).toHaveBeenCalledTimes(1);
		await expect(response.json()).resolves.toEqual({ ok: true, imported: 1 });
	});

	it('POST /api/import rolls back when import query fails', async () => {
		const payload = {
			version: 1,
			exported_at: new Date().toISOString(),
			activities: [
				{
					id: 5,
					title: 'Picnic',
					description: null,
					effort_level: 'medium',
					location_type: 'out',
					duration_minutes: 60,
					photo_url: null,
					status: 'ready',
					created_by_user_id: 1,
					tags: []
				}
			],
			tags: [],
			scores: [],
			schedules: []
		};

		const importError = new Error('insert failed');
		mocks.clientQuery.mockImplementation((text: string) => {
			if (text === 'BEGIN') {
				return Promise.resolve({ rows: [] });
			}
			if (text.startsWith('INSERT INTO activities')) {
				return Promise.reject(importError);
			}
			if (text === 'ROLLBACK') {
				return Promise.resolve({ rows: [] });
			}
			return Promise.resolve({ rows: [] });
		});

		await expect(
			POST({
				locals: { user: { id: 1, username: 'alice' } },
				request: new Request('http://localhost/api/import', {
					method: 'POST',
					body: JSON.stringify(payload)
				})
			} as never)
		).rejects.toBe(importError);

		expect(mocks.clientQuery.mock.calls.some(([text]) => text === 'ROLLBACK')).toBe(true);
		expect(mocks.clientQuery.mock.calls.some(([text]) => text === 'COMMIT')).toBe(false);
		expect(mocks.release).toHaveBeenCalledTimes(1);
	});

	it('POST /api/import returns 400 when import references unknown users or activities', async () => {
		const payload = {
			version: 1,
			exported_at: new Date().toISOString(),
			activities: [
				{
					id: '5',
					title: 'Picnic',
					description: null,
					effort_level: 'medium',
					location_type: 'out',
					duration_minutes: 60,
					photo_url: null,
					status: 'ready',
					created_by_user_id: '999',
					tags: []
				}
			],
			tags: [],
			scores: [],
			schedules: []
		};

		const fkError = Object.assign(new Error('foreign key violation'), { code: '23503' });
		mocks.clientQuery.mockImplementation((text: string) => {
			if (text === 'BEGIN') {
				return Promise.resolve({ rows: [] });
			}
			if (text.startsWith('INSERT INTO activities')) {
				return Promise.reject(fkError);
			}
			if (text === 'ROLLBACK') {
				return Promise.resolve({ rows: [] });
			}
			return Promise.resolve({ rows: [] });
		});

		const response = await POST({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/import', {
				method: 'POST',
				body: JSON.stringify(payload)
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.clientQuery.mock.calls.some(([text]) => text === 'ROLLBACK')).toBe(true);
		expect(mocks.release).toHaveBeenCalledTimes(1);
		await expect(response.json()).resolves.toEqual({ error: 'Import references unknown users or activities' });
	});
});
