import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();

vi.mock('$lib/server/db/pool.js', () => ({
	query: queryMock
}));

const { upsertTags } = await import('./tags.js');

describe('upsertTags', () => {
	beforeEach(() => {
		queryMock.mockReset();
	});

	it('throws explicit error when upsert returns no row', async () => {
		queryMock.mockResolvedValueOnce({ rows: [] });

		await expect(upsertTags([' Focus '])).rejects.toThrow(
			'Failed to upsert tag "focus": database did not return RETURNING id row'
		);
	});
});
