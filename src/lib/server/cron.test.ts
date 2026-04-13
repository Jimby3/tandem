import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { scheduleMock, completeOverdueSchedulesMock, emitMock, sendToUserMock, dbQueryMock } = vi.hoisted(() => ({
	scheduleMock: vi.fn(),
	completeOverdueSchedulesMock: vi.fn(),
	emitMock: vi.fn(),
	sendToUserMock: vi.fn(),
	dbQueryMock: vi.fn()
}));

vi.mock('node-cron', () => ({
	default: {
		schedule: scheduleMock
	}
}));

vi.mock('$lib/server/services/schedules.js', () => ({
	completeOverdueSchedules: completeOverdueSchedulesMock
}));

vi.mock('$lib/server/socket.js', () => ({
	emit: emitMock
}));

vi.mock('$lib/server/push/notifications.js', () => ({
	sendToUser: sendToUserMock
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: dbQueryMock
}));

const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function getScheduledJob(index: number) {
	const scheduledJob = scheduleMock.mock.calls[index]?.[1];
	if (typeof scheduledJob !== 'function') {
		throw new Error('Expected cron schedule callback');
	}
	return scheduledJob as () => Promise<void>;
}

describe('cron jobs', () => {
	beforeEach(() => {
		vi.resetModules();
		scheduleMock.mockReset();
		completeOverdueSchedulesMock.mockReset();
		emitMock.mockReset();
		sendToUserMock.mockReset();
		dbQueryMock.mockReset();
		infoSpy.mockClear();
		errorSpy.mockClear();
	});

	afterAll(() => {
		infoSpy.mockRestore();
		errorSpy.mockRestore();
	});

	it('schedules the overdue auto-complete and daily digest jobs once', async () => {
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		startCronJobs();

		expect(scheduleMock).toHaveBeenCalledTimes(2);
		expect(scheduleMock).toHaveBeenCalledWith('* * * * *', expect.any(Function));
		expect(scheduleMock).toHaveBeenCalledWith('0 9 * * *', expect.any(Function));
		expect(infoSpy).toHaveBeenCalledWith('[cron] Jobs started');
	});

	it('auto-completes overdue schedules and emits when count is positive', async () => {
		completeOverdueSchedulesMock.mockResolvedValue(2);
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		await getScheduledJob(0)();

		expect(completeOverdueSchedulesMock).toHaveBeenCalledTimes(1);
		expect(infoSpy).toHaveBeenCalledWith('[cron] Auto-completed overdue schedules:', 2);
		expect(emitMock).toHaveBeenCalledWith('scheduleAutoCompleted', { count: 2 });
	});

	it('does not emit scheduleAutoCompleted when nothing was auto-completed', async () => {
		completeOverdueSchedulesMock.mockResolvedValue(0);
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		await getScheduledJob(0)();

		expect(completeOverdueSchedulesMock).toHaveBeenCalledTimes(1);
		expect(emitMock).not.toHaveBeenCalled();
		expect(infoSpy).not.toHaveBeenCalledWith('[cron] Auto-completed overdue schedules:', 0);
	});

	it('logs errors from auto-complete job failures', async () => {
		const failure = new Error('db unavailable');
		completeOverdueSchedulesMock.mockRejectedValue(failure);
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		await getScheduledJob(0)();

		expect(errorSpy).toHaveBeenCalledWith('[cron] Failed to auto-complete overdue schedules:', failure);
		expect(emitMock).not.toHaveBeenCalled();
	});

	it('sends daily digest notifications for users with unscored activities', async () => {
		dbQueryMock.mockResolvedValue({
			rows: [
				{ user_id: 1, count: '1' },
				{ user_id: 2, count: '3' }
			]
		});
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		await getScheduledJob(1)();

		expect(dbQueryMock).toHaveBeenCalledTimes(1);
		const queryText = dbQueryMock.mock.calls[0]?.[0];
		expect(queryText).toContain('WITH paired_users AS');
		expect(queryText).toContain('a.created_by_user_id IN (SELECT id FROM paired_users)');
		expect(queryText).toContain('LEFT JOIN scores');
		expect(queryText).toContain('s.user_id = u.id');
		expect(queryText).toContain('WHERE s.id IS NULL');
		expect(sendToUserMock).toHaveBeenCalledTimes(2);
		expect(sendToUserMock).toHaveBeenNthCalledWith(1, {
			userId: 1,
			type: 'daily_digest_scoring',
			payload: {
				title: 'Activities waiting for your score',
				body: '1 activity needs your score',
				data: { tab: 'activities' }
			},
			windowMinutes: 1200
		});
		expect(sendToUserMock).toHaveBeenNthCalledWith(2, {
			userId: 2,
			type: 'daily_digest_scoring',
			payload: {
				title: 'Activities waiting for your score',
				body: '3 activities need your score',
				data: { tab: 'activities' }
			},
			windowMinutes: 1200
		});
	});

	it('continues daily digest sends when one recipient send fails', async () => {
		const failure = new Error('push down');
		dbQueryMock.mockResolvedValue({
			rows: [
				{ user_id: 1, count: '2' },
				{ user_id: 2, count: '1' }
			]
		});
		sendToUserMock.mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined);
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		await getScheduledJob(1)();

		expect(sendToUserMock).toHaveBeenCalledTimes(2);
		expect(errorSpy).toHaveBeenCalledWith('[cron] Daily digest send failed for user:', 1, failure);
	});

	it('logs daily digest errors and does not send notifications when query fails', async () => {
		const failure = new Error('digest query failed');
		dbQueryMock.mockRejectedValue(failure);
		const { startCronJobs } = await import('./cron.js');

		startCronJobs();
		await getScheduledJob(1)();

		expect(errorSpy).toHaveBeenCalledWith('[cron] Daily digest error:', failure);
		expect(sendToUserMock).not.toHaveBeenCalled();
	});
});
