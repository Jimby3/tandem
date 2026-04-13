import { query } from '$lib/server/db/pool.js';
import { hashPin } from '$lib/server/services/auth.js';

export class PinUpdateConflictError extends Error {
	constructor() {
		super('PIN changed while updating');
		this.name = 'PinUpdateConflictError';
	}
}

export class UserNotFoundError extends Error {
	constructor() {
		super('User not found');
		this.name = 'UserNotFoundError';
	}
}

export async function changePinForUser(userId: number, newPin: string, currentPinHash: string): Promise<void> {
	const pinHash = await hashPin(newPin);
	const result = await query<{ outcome: 'updated' | 'conflict' | 'not_found' }>(
		`WITH target AS (
			SELECT id
			FROM users
			WHERE id = $1
			FOR UPDATE
		),
		updated AS (
			UPDATE users
			SET pin_hash = $2
			WHERE id = $1
				AND pin_hash = $3
			RETURNING id
		)
		SELECT CASE
			WHEN EXISTS (SELECT 1 FROM updated) THEN 'updated'
			WHEN EXISTS (SELECT 1 FROM target) THEN 'conflict'
			ELSE 'not_found'
		END AS outcome`,
		[userId, pinHash, currentPinHash]
	);
	const outcome = result.rows[0]?.outcome;

	if (outcome === 'updated') {
		return;
	}

	if (outcome === 'not_found') {
		throw new UserNotFoundError();
	}

	throw new PinUpdateConflictError();
}
