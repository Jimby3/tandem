import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
	const query = vi.fn();
	const generateAuthUrl = vi.fn();
	const getToken = vi.fn();
	const setCredentials = vi.fn();
	const refreshAccessToken = vi.fn();
	const eventsInsert = vi.fn();
	const eventsDelete = vi.fn();
	const calendarFactory = vi.fn(() => ({
		events: {
			insert: eventsInsert,
			delete: eventsDelete
		}
	}));
	const OAuth2 = vi.fn(function OAuth2Mock() {
		return {
		generateAuthUrl,
		getToken,
		setCredentials,
		refreshAccessToken
		};
	});

	return {
		query,
		generateAuthUrl,
		getToken,
		setCredentials,
		refreshAccessToken,
		eventsInsert,
		eventsDelete,
		calendarFactory,
		OAuth2
	};
});

vi.mock('$env/dynamic/private', () => ({
	env: {
		GOOGLE_CLIENT_ID: 'google-client-id',
		GOOGLE_CLIENT_SECRET: 'google-client-secret',
		GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
		JWT_SECRET: 'test-secret-test-secret-test-secret-test'
	}
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: mocks.query
}));

vi.mock('googleapis', () => ({
	google: {
		auth: {
			OAuth2: mocks.OAuth2
		},
		calendar: mocks.calendarFactory
	}
}));

const {
	getAuthUrl,
	exchangeCodeForToken,
	storeToken,
	getTokenForUser,
	createCalendarEvent,
	deleteCalendarEvent,
	disconnectCalendar
} = await import('./calendar.js');

beforeEach(() => {
	Object.values(mocks).forEach((mockFn) => mockFn.mockReset());
	mocks.calendarFactory.mockReturnValue({
		events: {
			insert: mocks.eventsInsert,
			delete: mocks.eventsDelete
		}
	});
	mocks.OAuth2.mockImplementation(function OAuth2Mock() {
		return {
			generateAuthUrl: mocks.generateAuthUrl,
			getToken: mocks.getToken,
			setCredentials: mocks.setCredentials,
			refreshAccessToken: mocks.refreshAccessToken
		};
	});
});

describe('calendar service', () => {
	it('builds an auth URL with calendar scope', () => {
		mocks.generateAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth');

		const url = getAuthUrl('oauth-state');

		expect(url).toBe('https://accounts.google.com/o/oauth2/auth');
		expect(mocks.OAuth2).toHaveBeenCalledWith(
			'google-client-id',
			'google-client-secret',
			'http://localhost:5173/api/auth/google/callback'
		);
		expect(mocks.generateAuthUrl).toHaveBeenCalledWith({
			access_type: 'offline',
			prompt: 'consent',
			scope: ['https://www.googleapis.com/auth/calendar.events'],
			state: 'oauth-state'
		});
	});

	it('exchanges OAuth code for token credentials', async () => {
		mocks.getToken.mockResolvedValue({
			tokens: { access_token: 'token-value' }
		});

		const token = await exchangeCodeForToken('auth-code');

		expect(mocks.getToken).toHaveBeenCalledWith('auth-code');
		expect(token).toEqual({ access_token: 'token-value' });
	});

	it('stores the Google token as jsonb', async () => {
		const token = { access_token: 'token-value' };

		await storeToken(7, token);

		expect(mocks.query).toHaveBeenCalledWith('UPDATE users SET google_calendar_token = $1 WHERE id = $2', [
			expect.any(String),
			7
		]);
		const storedPayload = String(mocks.query.mock.calls[0]?.[1]?.[0] ?? '');
		const storedEnvelope = JSON.parse(storedPayload);
		expect(storedEnvelope).toMatchObject({
			v: 1,
			iv: expect.any(String),
			tag: expect.any(String),
			ciphertext: expect.any(String)
		});
		expect(storedEnvelope).not.toHaveProperty('access_token');
	});

	it('returns stored token for a user when present', async () => {
		mocks.query.mockResolvedValue({ rows: [{ google_calendar_token: { access_token: 'token-value' } }] });

		const token = await getTokenForUser(7);

		expect(token).toEqual({ access_token: 'token-value' });
	});

	it('decrypts encrypted tokens loaded from the database', async () => {
		const token = {
			access_token: 'token-value',
			refresh_token: 'refresh-token'
		};
		await storeToken(7, token);
		const storedPayload = JSON.parse(String(mocks.query.mock.calls[0]?.[1]?.[0] ?? '{}'));
		mocks.query.mockReset();
		mocks.query.mockResolvedValue({ rows: [{ google_calendar_token: storedPayload }] });

		const decryptedToken = await getTokenForUser(7);

		expect(decryptedToken).toMatchObject(token);
	});

	it('returns null when no token is stored', async () => {
		mocks.query.mockResolvedValue({ rows: [{ google_calendar_token: null }] });

		const token = await getTokenForUser(7);

		expect(token).toBeNull();
	});

	it('creates a calendar event for users with valid token', async () => {
		const start = new Date('2026-05-10T10:00:00.000Z');
		const end = new Date('2026-05-10T11:00:00.000Z');
		mocks.query.mockResolvedValue({
			rows: [{ google_calendar_token: { access_token: 'token-value', expiry_date: Date.now() + 3600000 } }]
		});
		mocks.eventsInsert.mockResolvedValue({
			data: { id: 'event-123' }
		});

		const eventId = await createCalendarEvent(7, {
			summary: 'Brunch',
			description: 'Sunday brunch',
			start,
			end
		});

		expect(eventId).toBe('event-123');
		expect(mocks.setCredentials).toHaveBeenCalledWith({ access_token: 'token-value', expiry_date: expect.any(Number) });
		expect(mocks.eventsInsert).toHaveBeenCalledWith({
			calendarId: 'primary',
			requestBody: {
				summary: 'Brunch',
				description: 'Sunday brunch',
				start: { dateTime: start.toISOString(), timeZone: 'UTC' },
				end: { dateTime: end.toISOString(), timeZone: 'UTC' }
			}
		});
	});

	it('refreshes expiring tokens before creating an event', async () => {
		const expiringToken = {
			access_token: 'old-token',
			refresh_token: 'old-refresh-token',
			expiry_date: Date.now() + 120000
		};
		const refreshedToken = { access_token: 'new-token', expiry_date: Date.now() + 3600000 };
		mocks.query
			.mockResolvedValueOnce({ rows: [{ google_calendar_token: expiringToken }] })
			.mockResolvedValueOnce({ rows: [] });
		mocks.refreshAccessToken.mockResolvedValue({ credentials: refreshedToken });
		mocks.eventsInsert.mockResolvedValue({ data: { id: 'event-456' } });

		await createCalendarEvent(7, {
			summary: 'Dinner',
			start: new Date('2026-05-10T18:00:00.000Z'),
			end: new Date('2026-05-10T19:00:00.000Z')
		});

		expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(1);
		expect(mocks.setCredentials).toHaveBeenLastCalledWith(
			expect.objectContaining({
				access_token: 'new-token',
				refresh_token: 'old-refresh-token'
			})
		);
		expect(mocks.query).toHaveBeenNthCalledWith(2, 'UPDATE users SET google_calendar_token = $1 WHERE id = $2', [
			expect.any(String),
			7
		]);
	});

	it('returns null from createCalendarEvent when no token exists', async () => {
		mocks.query.mockResolvedValue({ rows: [{ google_calendar_token: null }] });

		const eventId = await createCalendarEvent(7, {
			summary: 'No token event',
			start: new Date('2026-05-10T12:00:00.000Z'),
			end: new Date('2026-05-10T13:00:00.000Z')
		});

		expect(eventId).toBeNull();
		expect(mocks.eventsInsert).not.toHaveBeenCalled();
	});

	it('deletes a calendar event when token exists', async () => {
		mocks.query.mockResolvedValue({ rows: [{ google_calendar_token: { access_token: 'token-value' } }] });
		mocks.eventsDelete.mockResolvedValue({});

		await deleteCalendarEvent(7, 'event-123');

		expect(mocks.eventsDelete).toHaveBeenCalledWith({ calendarId: 'primary', eventId: 'event-123' });
	});

	it('does not throw when deleting a calendar event fails', async () => {
		mocks.query.mockResolvedValue({ rows: [{ google_calendar_token: { access_token: 'token-value' } }] });
		mocks.eventsDelete.mockRejectedValue(new Error('delete failed'));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		try {
			await expect(deleteCalendarEvent(7, 'event-123')).resolves.toBeUndefined();
			expect(mocks.eventsDelete).toHaveBeenCalledWith({ calendarId: 'primary', eventId: 'event-123' });
		} finally {
			consoleErrorSpy.mockRestore();
		}
	});

	it('does not throw when token lookup fails before delete', async () => {
		mocks.query.mockRejectedValue(new Error('lookup failed'));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		try {
			await expect(deleteCalendarEvent(7, 'event-123')).resolves.toBeUndefined();
			expect(mocks.eventsDelete).not.toHaveBeenCalled();
		} finally {
			consoleErrorSpy.mockRestore();
		}
	});

	it('disconnects Google Calendar for a user', async () => {
		await disconnectCalendar(7);

		expect(mocks.query).toHaveBeenCalledWith('UPDATE users SET google_calendar_token = NULL WHERE id = $1', [7]);
	});
});
