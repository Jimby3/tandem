import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { acceptSchedule, cancelSchedule, declineSchedule, updateScheduleTime } from '$lib/server/services/schedules.js';
import { createCalendarEvent, deleteCalendarEvent } from '$lib/server/services/calendar.js';
import { query } from '$lib/server/db/pool.js';
import { emit } from '$lib/server/socket.js';
import { sendToPartner } from '$lib/server/push/notifications.js';

const updateScheduleSchema = z.discriminatedUnion('action', [
	z.object({ action: z.enum(['accept', 'decline', 'cancel']) }),
	z.object({ action: z.literal('edit'), proposed_time: z.string().datetime() })
]);

function parsePositiveId(value: number | string | null | undefined) {
	if (value === null || value === undefined) {
		return null;
	}

	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function formatError(error: unknown) {
	return error instanceof Error ? error.message : String(error);
}

async function resolvePartnerUserId(proposerUserId: number): Promise<number | null> {
	const partnerResult = await query<{ id: number | string }>(
		`SELECT id
		 FROM users
		 WHERE id != $1
		 ORDER BY id ASC`,
		[proposerUserId]
	);
	if (partnerResult.rows.length !== 1) {
		return null;
	}

	return parsePositiveId(partnerResult.rows[0]?.id);
}

async function cleanupCreatedCalendarEvents({
	proposerUserId,
	partnerUserId,
	proposerEventId,
	partnerEventId
}: {
	proposerUserId: number;
	partnerUserId: number | null;
	proposerEventId: string | null;
	partnerEventId: string | null;
}) {
	const cleanupTasks: Array<Promise<void>> = [];
	if (proposerEventId) {
		cleanupTasks.push(deleteCalendarEvent(proposerUserId, proposerEventId));
	}
	if (partnerEventId && partnerUserId) {
		cleanupTasks.push(deleteCalendarEvent(partnerUserId, partnerEventId));
	}

	const cleanupResults = await Promise.allSettled(cleanupTasks);
	for (const cleanupResult of cleanupResults) {
		if (cleanupResult.status === 'rejected') {
			console.error('Failed to clean up calendar event after persistence issue:', formatError(cleanupResult.reason));
		}
	}
}

async function syncAcceptedScheduleCalendarEvents(scheduleId: number): Promise<void> {
	const detailsResult = await query<{
		proposed_time: Date;
		activity_title: string;
		duration_minutes: number | null;
		proposed_by: number | string;
		activity_created_by: number | string;
	}>(
		`SELECT
			s.proposed_time,
			s.proposed_by,
			a.title AS activity_title,
			a.duration_minutes,
			a.created_by_user_id AS activity_created_by
		 FROM schedules s
		 JOIN activities a ON a.id = s.activity_id
		 WHERE s.id = $1
			AND s.status = 'accepted'
		 FOR UPDATE`,
		[scheduleId]
	);
	const details = detailsResult.rows[0];
	if (!details) {
		return;
	}

	const proposerUserId = parsePositiveId(details.proposed_by);
	if (!proposerUserId) {
		return;
	}

	const partnerUserId = await resolvePartnerUserId(proposerUserId);
	const start = new Date(details.proposed_time);
	const durationMinutes =
		typeof details.duration_minutes === 'number' && details.duration_minutes > 0 ? details.duration_minutes : 60;
	const end = new Date(start.getTime() + durationMinutes * 60_000);

	const [proposerResult, partnerResult] = await Promise.allSettled([
		createCalendarEvent(proposerUserId, {
			summary: details.activity_title,
			start,
			end
		}),
		partnerUserId
			? createCalendarEvent(partnerUserId, {
					summary: details.activity_title,
					start,
					end
				})
			: Promise.resolve<string | null>(null)
	]);

	if (proposerResult.status === 'rejected') {
		console.error('Failed to create proposer calendar event:', formatError(proposerResult.reason));
	}
	if (partnerResult.status === 'rejected') {
		console.error('Failed to create partner calendar event:', formatError(partnerResult.reason));
	}

	const proposerEventId = proposerResult.status === 'fulfilled' ? proposerResult.value : null;
	const partnerEventId = partnerResult.status === 'fulfilled' ? partnerResult.value : null;

	try {
		const updateResult = await query(
			`UPDATE schedules SET
				proposer_calendar_event_id = $1,
				partner_calendar_event_id = $2
			 WHERE id = $3
				AND status = 'accepted'`,
			[proposerEventId, partnerEventId, scheduleId]
		);
		if (updateResult.rowCount !== 1) {
			await cleanupCreatedCalendarEvents({
				proposerUserId,
				partnerUserId,
				proposerEventId,
				partnerEventId
			});
		}
	} catch (updateError) {
		await cleanupCreatedCalendarEvents({
			proposerUserId,
			partnerUserId,
			proposerEventId,
			partnerEventId
		});
		throw updateError;
	}
}

async function deleteScheduleCalendarEvents(scheduleId: number): Promise<void> {
	const eventsResult = await query<{
		proposed_by: number | string;
		activity_created_by: number | string;
		proposer_calendar_event_id: string | null;
		partner_calendar_event_id: string | null;
	}>(
		`SELECT
			proposed_by,
			a.created_by_user_id AS activity_created_by,
			proposer_calendar_event_id,
			partner_calendar_event_id
		 FROM schedules s
		 JOIN activities a ON a.id = s.activity_id
		 WHERE s.id = $1`,
		[scheduleId]
	);
	const row = eventsResult.rows[0];
	if (!row) {
		return;
	}

	const proposerUserId = parsePositiveId(row.proposed_by);
	if (!proposerUserId) {
		return;
	}

	const partnerUserId = await resolvePartnerUserId(proposerUserId);
	const deletions: Array<Promise<void>> = [];
	if (row.proposer_calendar_event_id) {
		deletions.push(deleteCalendarEvent(proposerUserId, row.proposer_calendar_event_id));
	}
	if (row.partner_calendar_event_id && partnerUserId) {
		deletions.push(deleteCalendarEvent(partnerUserId, row.partner_calendar_event_id));
	}

	const results = await Promise.allSettled(deletions);
	for (const result of results) {
		if (result.status === 'rejected') {
			console.error('Failed to delete calendar event:', formatError(result.reason));
		}
	}
}

export const PUT: RequestHandler = async ({ locals, params, request }) => {
if (!locals.user) {
return json({ error: 'Unauthorized' }, { status: 401 });
}

const paramId = params.id;
if (!paramId) {
return json({ error: 'Invalid schedule id' }, { status: 400 });
}

	const scheduleId = parsePositiveId(paramId);
	if (!scheduleId) {
return json({ error: 'Invalid schedule id' }, { status: 400 });
	}

let body: unknown;
try {
body = await request.json();
} catch {
return json({ error: 'Invalid request body' }, { status: 400 });
}

	const parsedBody = updateScheduleSchema.safeParse(body);
	if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
	}

	if (parsedBody.data.action === 'accept') {
const accepted = await acceptSchedule(scheduleId);
if (!accepted) {
return json({ error: 'Schedule not found' }, { status: 404 });
}
		try {
			await syncAcceptedScheduleCalendarEvents(scheduleId);
		} catch (calendarError) {
			console.error('Failed to sync calendar events on schedule accept:', formatError(calendarError));
		}
emit('scheduleConfirmed', { id: scheduleId });
		try {
			await sendToPartner({
				actorUserId: locals.user.id,
				type: 'schedule_accepted',
				payload: {
					title: 'Schedule accepted! 🎉',
					body: 'Your proposal was accepted.'
				}
			});
		} catch (notificationError) {
			console.error('Failed to send schedule accepted notification:', notificationError);
		}
	}

	if (parsedBody.data.action === 'decline') {
const declined = await declineSchedule(scheduleId);
if (!declined) {
return json({ error: 'Schedule not found' }, { status: 404 });
}
		try {
			await deleteScheduleCalendarEvents(scheduleId);
		} catch (calendarError) {
			console.error('Failed to delete calendar events on schedule decline:', formatError(calendarError));
		}
emit('scheduleCancelled', { id: scheduleId, reason: 'declined' });
		try {
			await sendToPartner({
				actorUserId: locals.user.id,
				type: 'schedule_declined',
				payload: {
					title: 'Schedule declined',
					body: 'Your proposal was declined.'
				}
			});
		} catch (notificationError) {
			console.error('Failed to send schedule declined notification:', notificationError);
		}
	}

	if (parsedBody.data.action === 'cancel') {
const cancelled = await cancelSchedule(scheduleId);
if (!cancelled) {
return json({ error: 'Schedule not found' }, { status: 404 });
}
		try {
			await deleteScheduleCalendarEvents(scheduleId);
		} catch (calendarError) {
			console.error('Failed to delete calendar events on schedule cancel:', formatError(calendarError));
		}
emit('scheduleCancelled', { id: scheduleId, reason: 'cancelled' });
		try {
			await sendToPartner({
				actorUserId: locals.user.id,
				type: 'schedule_cancelled',
				payload: {
					title: 'Schedule cancelled',
					body: 'A scheduled activity was cancelled.'
				}
			});
		} catch (notificationError) {
			console.error('Failed to send schedule cancelled notification:', notificationError);
		}
	}

	if (parsedBody.data.action === 'edit') {
		const updated = await updateScheduleTime(
			scheduleId,
			locals.user.id,
			parsedBody.data.proposed_time
		);
		if (!updated) {
			return json({ error: 'Schedule not found or not editable' }, { status: 404 });
		}
		emit('scheduleProposed', updated);
		try {
			await sendToPartner({
				actorUserId: locals.user.id,
				type: 'schedule_proposed',
				payload: {
					title: 'Proposal time updated',
					body: 'Your partner changed the proposed time.'
				}
			});
		} catch (notificationError) {
			console.error('Failed to send schedule updated notification:', notificationError);
		}
	}

	return json({ ok: true });
};
