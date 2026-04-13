import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	query: vi.fn(),
	verifyPin: vi.fn(),
	changePinForUser: vi.fn(),
	UserNotFoundError: class UserNotFoundError extends Error {},
	PinUpdateConflictError: class PinUpdateConflictError extends Error {}
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: mocks.query
}));

vi.mock('$lib/server/services/auth.js', () => ({
	verifyPin: mocks.verifyPin
}));

vi.mock('../../../routes/api/settings/pin/change-pin.js', () => ({
	changePinForUser: mocks.changePinForUser,
	UserNotFoundError: mocks.UserNotFoundError,
	PinUpdateConflictError: mocks.PinUpdateConflictError
}));

const { PUT } = await import('../../../routes/api/settings/pin/+server.js');

beforeEach(() => {
	mocks.query.mockReset();
	mocks.verifyPin.mockReset();
	mocks.changePinForUser.mockReset();
});

describe('pin route', () => {
	it('PUT /api/settings/pin returns unauthorized when user is missing', async () => {
		const response = await PUT({
			locals: { user: null },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: '1234', new_pin: '5678' })
			})
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('PUT /api/settings/pin returns 400 for malformed JSON', async () => {
		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: '{'
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('PUT /api/settings/pin returns 400 for invalid request schema', async () => {
		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: '123', new_pin: '9' })
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('PUT /api/settings/pin returns 404 when user row does not exist', async () => {
		mocks.query.mockResolvedValue({ rows: [] });

		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: '1234', new_pin: '5678' })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'User not found' });
	});

	it('PUT /api/settings/pin returns 403 when current pin is incorrect', async () => {
		mocks.query.mockResolvedValue({ rows: [{ pin_hash: 'hash' }] });
		mocks.verifyPin.mockResolvedValue(false);

		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: '1234', new_pin: '5678' })
			})
		} as never);

		expect(response.status).toBe(403);
		expect(mocks.changePinForUser).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Current PIN is incorrect' });
	});

	it('PUT /api/settings/pin accepts non-digit PINs that meet length requirements', async () => {
		mocks.query.mockResolvedValue({ rows: [{ pin_hash: 'hash' }] });
		mocks.verifyPin.mockResolvedValue(true);
		mocks.changePinForUser.mockResolvedValue(undefined);

		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: 'abcd', new_pin: 'wxyz' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.query).toHaveBeenCalledWith('SELECT pin_hash FROM users WHERE id = $1', [1]);
		expect(mocks.verifyPin).toHaveBeenCalledWith('abcd', 'hash');
		expect(mocks.changePinForUser).toHaveBeenCalledWith(1, 'wxyz', 'hash');
		await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('PUT /api/settings/pin maps missing-user update races to 404', async () => {
		mocks.query.mockResolvedValue({ rows: [{ pin_hash: 'hash' }] });
		mocks.verifyPin.mockResolvedValue(true);
		mocks.changePinForUser.mockRejectedValue(new mocks.UserNotFoundError('User not found'));

		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: '1234', new_pin: '5678' })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'User not found' });
	});

	it('PUT /api/settings/pin returns 409 when pin changes concurrently', async () => {
		mocks.query.mockResolvedValue({ rows: [{ pin_hash: 'hash' }] });
		mocks.verifyPin.mockResolvedValue(true);
		mocks.changePinForUser.mockRejectedValue(new mocks.PinUpdateConflictError('PIN update conflict'));

		const response = await PUT({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/settings/pin', {
				method: 'PUT',
				body: JSON.stringify({ current_pin: '1234', new_pin: '5678' })
			})
		} as never);

		expect(response.status).toBe(409);
		await expect(response.json()).resolves.toEqual({ error: 'PIN changed while updating. Please try again.' });
	});
});
