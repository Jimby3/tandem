import { json, type RequestHandler } from '@sveltejs/kit';

import { getPublicKey } from '$lib/server/push/vapid.js';

export const GET: RequestHandler = async () => {
	return json({ publicKey: getPublicKey() });
};
