import webpush from 'web-push';
import { env } from '$env/dynamic/private';

import { query } from '$lib/server/db/pool.js';

export type PushPayload = {
	title: string;
	body: string;
	data?: Record<string, unknown>;
};

interface PushSubscriptionRow {
	id: number | string;
	subscription_json: unknown;
}

type PushError = Error & {
	statusCode?: number;
};

let configured = false;
let configChecked = false;

function isPushSubscription(value: unknown): value is webpush.PushSubscription {
	if (!value || typeof value !== 'object') {
		return false;
	}

	const subscription = value as { endpoint?: unknown };
	return typeof subscription.endpoint === 'string' && subscription.endpoint.length > 0;
}

function ensureConfigured() {
	if (configured) {
		return true;
	}

	if (configChecked) {
		return false;
	}
	configChecked = true;

	const publicKey = env.VAPID_PUBLIC_KEY;
	const privateKey = env.VAPID_PRIVATE_KEY;
	const subject = env.VAPID_SUBJECT;
	if (!publicKey || !privateKey || !subject) {
		console.warn('VAPID keys not configured — push notifications disabled');
		return false;
	}

	webpush.setVapidDetails(subject, publicKey, privateKey);
	configured = true;
	return true;
}

export function getPublicKey(): string {
	return env.VAPID_PUBLIC_KEY ?? '';
}

export async function sendPushToUser(userId: number, payload: PushPayload): Promise<number> {
	if (!ensureConfigured()) {
		return 0;
	}

	const subscriptions = await query<PushSubscriptionRow>(
		`SELECT id, subscription_json
		 FROM push_subscriptions
		 WHERE user_id = $1`,
		[userId]
	);
	if (subscriptions.rows.length === 0) {
		return 0;
	}

	const serializedPayload = JSON.stringify(payload);

	const sends = subscriptions.rows.map(async (row) => {
		if (!isPushSubscription(row.subscription_json)) {
			await query('DELETE FROM push_subscriptions WHERE id = $1', [row.id]);
			return false;
		}

		try {
			await webpush.sendNotification(row.subscription_json, serializedPayload);
			return true;
		} catch (error) {
			const pushError = error as PushError;
			if (pushError.statusCode === 410 || pushError.statusCode === 404) {
				await query('DELETE FROM push_subscriptions WHERE id = $1', [row.id]);
				return false;
			}

			console.error('Push send error:', pushError.message);
			return false;
		}
	});

	const results = await Promise.allSettled(sends);
	return results.reduce((deliveredCount, result) => {
		if (result.status === 'fulfilled' && result.value) {
			return deliveredCount + 1;
		}
		return deliveredCount;
	}, 0);
}
