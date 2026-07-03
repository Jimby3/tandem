import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

const { load } = await import('./settings/+page.js');
type SettingsPageLoadResult = Awaited<ReturnType<typeof load>>;

function expectPageData(result: SettingsPageLoadResult) {
	expect(result).toBeDefined();
	if (result === undefined) {
		throw new Error('Expected settings load to return data');
	}
	return result;
}

describe('settings page load', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('returns user profile and calendar flags when /api/me succeeds', async () => {
		const userPayload = {
			id: 3,
			username: 'alice',
			notifications_enabled: false,
			has_calendar: true,
			partner_username: 'bob'
		};
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce(userPayload)
		});

		const result = expectPageData(
			await load({
				fetch: fetchMock,
				url: new URL('http://localhost/settings?calendar=connected&error=oauth_failed')
			} as never)
		);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith('/api/me');
		expect(result).toEqual({
			user: userPayload,
			calendarConnected: true,
			calendarError: 'oauth_failed',
			calendarSuccess: true
		});
	});

	it('returns null user and empty calendar flags when /api/me is not ok', async () => {
		fetchMock.mockResolvedValueOnce({ ok: false });

		await expect(
			load({
				fetch: fetchMock,
				url: new URL('http://localhost/settings')
			} as never)
		).resolves.toEqual({
			user: null,
			calendarConnected: false,
			calendarError: null,
			calendarSuccess: false
		});
		expect(fetchMock).toHaveBeenCalledWith('/api/me');
	});

	it('returns null user and empty calendar flags when /api/me fetch throws', async () => {
		fetchMock.mockRejectedValueOnce(new Error('network down'));

		await expect(
			load({
				fetch: fetchMock,
				url: new URL('http://localhost/settings?error=oauth_failed')
			} as never)
		).resolves.toEqual({
			user: null,
			calendarConnected: false,
			calendarError: 'oauth_failed',
			calendarSuccess: false
		});
		expect(fetchMock).toHaveBeenCalledWith('/api/me');
	});
});
