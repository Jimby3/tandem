import { beforeEach, describe, expect, it, vi } from 'vitest';

const refreshMock = vi.hoisted(() => vi.fn());

vi.mock('$app/environment', () => ({
	browser: true
}));

vi.mock('$lib/stores/auth.js', () => ({
	authStore: {
		refresh: refreshMock
	}
}));

const { load } = await import('./+page.js');

describe('login page load', () => {
	beforeEach(() => {
		refreshMock.mockReset();
	});

	it('does not redirect when server session is unauthenticated', async () => {
		refreshMock.mockResolvedValue(false);

		await expect(load({} as never)).resolves.toBeUndefined();
		expect(refreshMock).toHaveBeenCalledTimes(1);
	});

	it('redirects to root when server session is authenticated', async () => {
		refreshMock.mockResolvedValue(true);

		await expect(load({} as never)).rejects.toMatchObject({ status: 303, location: '/' });
		expect(refreshMock).toHaveBeenCalledTimes(1);
	});
});
