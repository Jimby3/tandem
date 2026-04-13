import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';

import { query } from '$lib/server/db/pool.js';
import { verifyPin } from '$lib/server/services/auth.js';
import { changePinForUser, PinUpdateConflictError, UserNotFoundError } from './change-pin.js';

const pinValueSchema = z.string().min(4).max(12);
const pinChangeSchema = z.object({
	current_pin: pinValueSchema,
	new_pin: pinValueSchema
});

export const PUT: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsedBody = pinChangeSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const pinHashResult = await query<{ pin_hash: string }>('SELECT pin_hash FROM users WHERE id = $1', [locals.user.id]);
	const row = pinHashResult.rows[0];
	if (!row) {
		return json({ error: 'User not found' }, { status: 404 });
	}

	const currentPinIsValid = await verifyPin(parsedBody.data.current_pin, row.pin_hash);
	if (!currentPinIsValid) {
		return json({ error: 'Current PIN is incorrect' }, { status: 403 });
	}

	try {
		await changePinForUser(locals.user.id, parsedBody.data.new_pin, row.pin_hash);
	} catch (error) {
		if (error instanceof UserNotFoundError) {
			return json({ error: 'User not found' }, { status: 404 });
		}
		if (error instanceof PinUpdateConflictError) {
			return json({ error: 'PIN changed while updating. Please try again.' }, { status: 409 });
		}
		throw error;
	}

	return json({ ok: true });
};
