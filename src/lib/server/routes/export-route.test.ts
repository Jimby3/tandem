import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	connect: vi.fn(),
	clientQuery: vi.fn(),
	release: vi.fn()
}));

vi.mock('$lib/server/db/pool.js', () => ({
	pool: {
		connect: mocks.connect
	}
}));

const { GET } = await import('../../../routes/api/export/+server.js');

beforeEach(() => {
	mocks.connect.mockReset();
	mocks.clientQuery.mockReset();
	mocks.release.mockReset();

	mocks.connect.mockResolvedValue({
		query: mocks.clientQuery,
		release: mocks.release
	});
});

describe('export route', () => {
	it('GET /api/export returns unauthorized when user is missing', async () => {
		const response = await GET({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.connect).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/export returns a JSON export attachment', async () => {
		mocks.clientQuery.mockImplementation((text: string) => {
			if (text.startsWith('BEGIN TRANSACTION')) {
				return Promise.resolve({ rows: [] });
			}
			if (text.includes('FROM activities a')) {
				return Promise.resolve({ rows: [{ id: 1, title: 'Picnic', tags: ['outdoors'] }] });
			}
			if (text.includes('SELECT * FROM tags')) {
				return Promise.resolve({ rows: [{ id: 2, name: 'outdoors' }] });
			}
			if (text.includes('SELECT * FROM scores')) {
				return Promise.resolve({ rows: [{ id: 3, activity_id: 1, user_id: 2, score: 8 }] });
			}
			if (text.includes('FROM schedules s')) {
				return Promise.resolve({ rows: [{ id: 4, activity_id: 1, activity_title: 'Picnic', status: 'pending' }] });
			}
			if (text === 'COMMIT') {
				return Promise.resolve({ rows: [] });
			}

			throw new Error(`Unexpected query text: ${text}`);
		});

		const response = await GET({
			locals: { user: { id: 7, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.connect).toHaveBeenCalledTimes(1);
		expect(mocks.clientQuery).toHaveBeenCalledWith('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
		expect(mocks.clientQuery).toHaveBeenCalledWith('COMMIT');
		expect(mocks.release).toHaveBeenCalledTimes(1);
		expect(response.headers.get('content-type')).toContain('application/json');
		expect(response.headers.get('content-disposition')).toMatch(
			/^attachment; filename="tandem-export-\d{4}-\d{2}-\d{2}\.json"$/
		);

		const payload = JSON.parse(await response.text()) as Record<string, unknown>;
		expect(payload.version).toBe(1);
		expect(payload.exported_at).toEqual(expect.any(String));
		expect(payload.activities).toEqual([{ id: 1, title: 'Picnic', tags: ['outdoors'] }]);
		expect(payload.tags).toEqual([{ id: 2, name: 'outdoors' }]);
		expect(payload.scores).toEqual([{ id: 3, activity_id: 1, user_id: 2, score: 8 }]);
		expect(payload.schedules).toEqual([{ id: 4, activity_id: 1, activity_title: 'Picnic', status: 'pending' }]);
	});

	it('GET /api/export rolls back and rethrows when a query fails', async () => {
		const dbError = new Error('db failed');
		mocks.clientQuery.mockImplementation((text: string) => {
			if (text.startsWith('BEGIN TRANSACTION')) {
				return Promise.resolve({ rows: [] });
			}
			if (text.includes('FROM activities a')) {
				return Promise.reject(dbError);
			}
			if (text === 'ROLLBACK') {
				return Promise.resolve({ rows: [] });
			}
			return Promise.resolve({ rows: [] });
		});

		await expect(
			GET({
				locals: { user: { id: 7, username: 'alice' } }
			} as never)
		).rejects.toBe(dbError);

		expect(mocks.clientQuery).toHaveBeenCalledWith('ROLLBACK');
		expect(mocks.clientQuery).not.toHaveBeenCalledWith('COMMIT');
		expect(mocks.release).toHaveBeenCalledTimes(1);
	});
});
