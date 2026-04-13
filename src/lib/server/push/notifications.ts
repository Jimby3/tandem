import { query } from '$lib/server/db/pool.js';

import { sendPushToUser } from './vapid.js';

export type NotificationPayload = {
	title: string;
	body: string;
	data?: Record<string, unknown>;
};

interface SendOptions {
	userId: number;
	type: string;
	payload: NotificationPayload;
	windowMinutes?: number;
}

interface WasRecentlySentInput {
	userId: number;
	type: string;
	windowMinutes: number;
}

interface NotificationCountRow {
	count: number | string;
}

interface PartnerIdRow {
	id: number | string;
}

function parseUserId(value: number | string | undefined): number | null {
	if (value === undefined) {
		return null;
	}

	const id = Number(value);
	if (!Number.isSafeInteger(id) || id <= 0) {
		return null;
	}

	return id;
}

export async function wasRecentlySent({
	userId,
	type,
	windowMinutes
}: WasRecentlySentInput): Promise<boolean> {
	if (windowMinutes <= 0) {
		return false;
	}

	const result = await query<NotificationCountRow>(
		`SELECT COUNT(*)::int AS count
		 FROM notifications
		 WHERE user_id = $1
			AND type = $2
			AND sent_at > NOW() - ($3::int * INTERVAL '1 minute')`,
		[userId, type, windowMinutes]
	);
	return Number(result.rows[0]?.count ?? 0) > 0;
}

export async function logNotification({
	userId,
	type,
	payload
}: {
	userId: number;
	type: string;
	payload: NotificationPayload;
}): Promise<void> {
	await query(
		`INSERT INTO notifications (user_id, type, payload)
		 VALUES ($1, $2, $3::jsonb)`,
		[userId, type, JSON.stringify(payload)]
	);
}

export async function sendToUser({
	userId,
	type,
	payload,
	windowMinutes = 0
}: SendOptions): Promise<void> {
	const userResult = await query<{ notifications_enabled: boolean }>(
		`SELECT notifications_enabled
		 FROM users
		 WHERE id = $1`,
		[userId]
	);
	if (!userResult.rows[0]?.notifications_enabled) {
		return;
	}

	const recentlySent = await wasRecentlySent({ userId, type, windowMinutes });
	if (recentlySent) {
		return;
	}

	const deliveredCount = await sendPushToUser(userId, payload);
	if (deliveredCount === 0) {
		return;
	}

	await logNotification({ userId, type, payload });
}

export async function sendToPartner({
	actorUserId,
	type,
	payload,
	windowMinutes = 0
}: {
	actorUserId: number;
	type: string;
	payload: NotificationPayload;
	windowMinutes?: number;
}): Promise<void> {
	const partnerResult = await query<PartnerIdRow>(
		`SELECT id
		 FROM users
		 WHERE id != $1
		 ORDER BY id ASC`,
		[actorUserId]
	);
	if (partnerResult.rows.length !== 1) {
		return;
	}

	const partnerId = parseUserId(partnerResult.rows[0]?.id);
	if (!partnerId) {
		return;
	}

	await sendToUser({
		userId: partnerId,
		type,
		payload,
		windowMinutes
	});
}
