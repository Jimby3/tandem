import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchMock } = vi.hoisted(() => {
	const fetchMock = vi.fn();

	return { fetchMock };
});

vi.mock('$app/environment', () => ({
	browser: true
}));

vi.stubGlobal('fetch', fetchMock);

const { authStore } = await import('./auth.js');

describe('auth store', () => {
	beforeEach(() => {
		fetchMock.mockReset();
		fetchMock.mockResolvedValue({ ok: true, status: 200 });
	});

	afterEach(async () => {
		let current = false;
		const unsubscribe = authStore.subscribe((value) => {
			current = value;
		});

		if (current) {
			await authStore.logout();
		}

		unsubscribe();
	});

	it('refresh reflects authenticated server session', async () => {
		fetchMock.mockResolvedValueOnce({ ok: true, status: 200 });
		let current = false;
		const unsubscribe = authStore.subscribe((value) => {
			current = value;
		});

		await expect(authStore.refresh()).resolves.toBe(true);

		expect(fetchMock).toHaveBeenCalledWith('/api/auth/session');
		expect(current).toBe(true);
		unsubscribe();
	});

	it('refresh clears auth state when session is unauthorized', async () => {
		authStore.login();
		fetchMock.mockResolvedValueOnce({ ok: false, status: 401 });
		let current = true;
		const unsubscribe = authStore.subscribe((value) => {
			current = value;
		});

		await expect(authStore.refresh()).resolves.toBe(false);

		expect(fetchMock).toHaveBeenCalledWith('/api/auth/session');
		expect(current).toBe(false);
		unsubscribe();
	});

	it('calls the logout endpoint and clears local state on success', async () => {
		let current = false;
		const unsubscribe = authStore.subscribe((value) => {
			current = value;
		});

		authStore.login();

		await authStore.logout();

		expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', {
			method: 'POST',
			credentials: 'same-origin'
		});
		expect(current).toBe(false);
		unsubscribe();
	});

	it('surfaces logout failures and keeps local state intact', async () => {
		fetchMock.mockRejectedValueOnce(new Error('network down'));

		let current = false;
		const unsubscribe = authStore.subscribe((value) => {
			current = value;
		});

		authStore.login();

		await expect(authStore.logout()).rejects.toThrow('network down');

		expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', {
			method: 'POST',
			credentials: 'same-origin'
		});
		expect(current).toBe(true);
		unsubscribe();
	});
});
