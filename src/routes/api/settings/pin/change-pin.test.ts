import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	query: vi.fn(),
	hashPin: vi.fn()
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: mocks.query
}));

vi.mock('$lib/server/services/auth.js', () => ({
	hashPin: mocks.hashPin
}));

const { changePinForUser, PinUpdateConflictError, UserNotFoundError } = await import('./change-pin.js');

beforeEach(() => {
	mocks.query.mockReset();
	mocks.hashPin.mockReset();
});

describe('changePinForUser', () => {
	it('hashes pin and updates users.pin_hash when current hash matches', async () => {
		mocks.hashPin.mockResolvedValue('hashed-pin');
		mocks.query.mockResolvedValue({ rows: [{ outcome: 'updated' }] });

		await changePinForUser(7, '9876', 'current-hash');

		expect(mocks.hashPin).toHaveBeenCalledWith('9876');
		expect(mocks.query).toHaveBeenCalledWith(
			expect.stringContaining('WITH target AS'),
			[7, 'hashed-pin', 'current-hash']
		);
	});

	it('throws PinUpdateConflictError when user exists but current hash changed', async () => {
		mocks.hashPin.mockResolvedValue('hashed-pin');
		mocks.query.mockResolvedValueOnce({ rows: [{ outcome: 'conflict' }] });

		await expect(changePinForUser(7, '9876', 'current-hash')).rejects.toBeInstanceOf(PinUpdateConflictError);
		expect(mocks.query).toHaveBeenCalledTimes(1);
	});

	it('throws UserNotFoundError when the user row is missing', async () => {
		mocks.hashPin.mockResolvedValue('hashed-pin');
		mocks.query.mockResolvedValueOnce({ rows: [{ outcome: 'not_found' }] });

		await expect(changePinForUser(7, '9876', 'current-hash')).rejects.toBeInstanceOf(UserNotFoundError);
	});
});
