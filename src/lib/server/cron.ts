import cron from 'node-cron';
import { emit } from '$lib/server/socket.js';
import { completeOverdueSchedules } from '$lib/server/services/schedules.js';
import { query as dbQuery } from '$lib/server/db/pool.js';
import { sendToUser } from '$lib/server/push/notifications.js';

let started = false;

export function startCronJobs(): void {
	if (started) {
		return;
	}

	started = true;

	cron.schedule('* * * * *', async () => {
		try {
			const count = await completeOverdueSchedules();
			if (count > 0) {
				console.info('[cron] Auto-completed overdue schedules:', count);
				emit('scheduleAutoCompleted', { count });
			}
		} catch (error) {
			console.error('[cron] Failed to auto-complete overdue schedules:', error);
		}
	});

	cron.schedule('0 9 * * *', async () => {
		try {
			const result = await dbQuery<{ user_id: number | string; count: number | string }>(
				`WITH paired_users AS (
					 SELECT id
					 FROM users
					 ORDER BY id ASC
					 LIMIT 2
				 )
				 SELECT u.id AS user_id, COUNT(a.id)::int AS count
				 FROM paired_users u
				 JOIN activities a
					ON a.status = 'scoring'
					AND a.created_by_user_id IN (SELECT id FROM paired_users)
				 LEFT JOIN scores s ON s.activity_id = a.id AND s.user_id = u.id
				 WHERE s.id IS NULL
				 GROUP BY u.id
				 HAVING COUNT(a.id) > 0`
			);

			for (const row of result.rows) {
				const userId = Number(row.user_id);
				const count = Number(row.count);
				if (!Number.isSafeInteger(userId) || userId <= 0 || !Number.isFinite(count) || count <= 0) {
					continue;
				}

				try {
					await sendToUser({
						userId,
						type: 'daily_digest_scoring',
						payload: {
							title: 'Activities waiting for your score',
							body: `${count} ${count === 1 ? 'activity needs' : 'activities need'} your score`,
							data: { tab: 'activities' }
						},
						windowMinutes: 20 * 60
					});
				} catch (notificationError) {
					console.error('[cron] Daily digest send failed for user:', userId, notificationError);
				}
			}
		} catch (error) {
			console.error('[cron] Daily digest error:', error);
		}
	});

	console.info('[cron] Jobs started');
}
