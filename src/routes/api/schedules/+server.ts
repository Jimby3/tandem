import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { proposeSchedule } from '$lib/server/services/schedules.js';
import { emit } from '$lib/server/socket.js';
import { sendToPartner } from '$lib/server/push/notifications.js';

const proposeScheduleSchema = z.object({
activity_id: z.number().int().positive(),
proposed_time: z.string().datetime()
});

const proposalConflictErrors = new Set([
'Cannot propose schedule while existing schedule is accepted or completed'
]);

const isScheduleActivityFkViolation = (
error: unknown
): error is { code: string; constraint: string } => {
if (!error || typeof error !== 'object') {
return false;
}

const postgresError = error as { code?: unknown; constraint?: unknown };
return postgresError.code === '23503' && postgresError.constraint === 'schedules_activity_id_fkey';
};

export const POST: RequestHandler = async ({ locals, request }) => {
if (!locals.user) {
return json({ error: 'Unauthorized' }, { status: 401 });
}

let body: unknown;
try {
body = await request.json();
} catch {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const parsedBody = proposeScheduleSchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

try {
		const schedule = await proposeSchedule({
activityId: parsedBody.data.activity_id,
proposedBy: locals.user.id,
proposedTime: new Date(parsedBody.data.proposed_time)
		});

		emit('scheduleProposed', schedule);
		try {
			await sendToPartner({
				actorUserId: locals.user.id,
				type: 'schedule_proposed',
				payload: {
					title: 'New schedule proposal',
					body: `A date has been proposed for ${schedule.activity_id}`,
					data: { scheduleId: schedule.id }
				}
			});
		} catch (notificationError) {
			console.error('Failed to send schedule proposed notification:', notificationError);
		}
		return json(schedule, { status: 201 });
	} catch (error) {
if (error instanceof Error && proposalConflictErrors.has(error.message)) {
return json({ error: error.message }, { status: 409 });
}

if (isScheduleActivityFkViolation(error)) {
return json({ error: 'Activity not found' }, { status: 404 });
}

throw error;
}
};
