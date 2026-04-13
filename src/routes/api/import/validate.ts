import { z } from 'zod';

const isoDateString = z.string().datetime();
const positiveId = z
	.union([z.number(), z.string().regex(/^\d+$/)])
	.transform((value) => Number(value))
	.refine((value) => Number.isSafeInteger(value) && value > 0, 'Invalid positive identifier');

const activitySchema = z
	.object({
		id: positiveId,
		title: z.string().min(1),
		description: z.string().nullable(),
		effort_level: z.enum(['low', 'medium', 'high']),
		location_type: z.enum(['home', 'out']),
		duration_minutes: z.number().int().nonnegative().nullable(),
		photo_url: z.string().nullable(),
		status: z.enum(['scoring', 'ready', 'scheduled', 'done', 'archived']),
		created_by_user_id: positiveId.optional(),
		created_by: positiveId.optional(),
		scheduled_for: isoDateString.nullable().optional(),
		completed_at: isoDateString.nullable().optional(),
		archived_at: isoDateString.nullable().optional(),
		created_at: isoDateString.optional(),
		updated_at: isoDateString.optional(),
		tags: z.array(z.string()).default([])
	})
	.refine((activity) => activity.created_by_user_id !== undefined || activity.created_by !== undefined, {
		message: 'Activity created_by_user_id is required'
	});

const scoreSchema = z.object({
	id: positiveId.optional(),
	activity_id: positiveId,
	user_id: positiveId,
	score: z.number().int().min(1).max(10),
	created_at: isoDateString.optional(),
	updated_at: isoDateString.optional()
});

const scheduleSchema = z.object({
	id: positiveId,
	activity_id: positiveId,
	proposed_by: positiveId,
	proposed_time: isoDateString,
	status: z.enum(['pending', 'accepted', 'declined', 'cancelled', 'completed']),
	proposer_calendar_event_id: z.string().nullable().optional(),
	partner_calendar_event_id: z.string().nullable().optional(),
	created_at: isoDateString.optional(),
	activity_title: z.string().optional()
});

const ImportSchema = z.object({
	version: z.literal(1),
	exported_at: isoDateString,
	activities: z.array(activitySchema),
	tags: z.array(
		z.object({
			id: positiveId,
			name: z.string().min(1)
		})
	),
	scores: z.array(scoreSchema),
	schedules: z.array(scheduleSchema)
});

export type ImportPayload = z.infer<typeof ImportSchema>;

export function validateImportPayload(data: unknown) {
	return ImportSchema.parse(data);
}
