import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	proposeSchedule: vi.fn(),
	acceptSchedule: vi.fn(),
	declineSchedule: vi.fn(),
	cancelSchedule: vi.fn(),
	getUpcomingSchedule: vi.fn(),
	getPendingSchedules: vi.fn(),
	getOutgoingSchedules: vi.fn(),
	query: vi.fn(),
	createCalendarEvent: vi.fn(),
	deleteCalendarEvent: vi.fn(),
	emit: vi.fn(),
	sendToPartner: vi.fn()
}));

vi.mock('$lib/server/services/schedules.js', () => ({
proposeSchedule: mocks.proposeSchedule,
acceptSchedule: mocks.acceptSchedule,
	declineSchedule: mocks.declineSchedule,
	cancelSchedule: mocks.cancelSchedule,
	getUpcomingSchedule: mocks.getUpcomingSchedule,
	getPendingSchedules: mocks.getPendingSchedules,
	getOutgoingSchedules: mocks.getOutgoingSchedules
}));

vi.mock('$lib/server/socket.js', () => ({
	emit: mocks.emit
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: mocks.query
}));

vi.mock('$lib/server/services/calendar.js', () => ({
	createCalendarEvent: mocks.createCalendarEvent,
	deleteCalendarEvent: mocks.deleteCalendarEvent
}));

vi.mock('$lib/server/push/notifications.js', () => ({
	sendToPartner: mocks.sendToPartner
}));

const { POST: postSchedulesRoute } = await import('../../../routes/api/schedules/+server.js');
const { PUT: putScheduleRoute } = await import('../../../routes/api/schedules/[id]/+server.js');
const { GET: getUpcomingScheduleRoute } = await import('../../../routes/api/schedules/upcoming/+server.js');
const { GET: getPendingSchedulesRoute } = await import('../../../routes/api/schedules/pending/+server.js');
const { GET: getOutgoingSchedulesRoute } = await import('../../../routes/api/schedules/outgoing/+server.js');

beforeEach(() => {
Object.values(mocks).forEach((mock) => mock.mockReset());
	mocks.query.mockResolvedValue({ rows: [] });
	mocks.createCalendarEvent.mockResolvedValue(null);
	mocks.deleteCalendarEvent.mockResolvedValue(undefined);
});

describe('schedules routes', () => {
it('POST /api/schedules returns unauthorized when user is missing', async () => {
const response = await postSchedulesRoute({
locals: { user: null },
request: new Request('http://localhost/api/schedules', {
method: 'POST',
body: JSON.stringify({
activity_id: 2,
proposed_time: '2026-01-01T12:00:00.000Z'
})
})
} as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

it('POST /api/schedules returns 400 for invalid body', async () => {
const response = await postSchedulesRoute({
locals: { user: { id: 7, username: 'alice' } },
request: new Request('http://localhost/api/schedules', {
method: 'POST',
body: JSON.stringify({
activity_id: 'bad',
proposed_time: 'not-a-date'
})
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
});

	it('POST /api/schedules proposes a schedule and emits scheduleProposed', async () => {
const proposed = {
id: 4,
activity_id: 11,
proposed_by: 7,
proposed_time: '2026-06-01T12:00:00.000Z',
status: 'pending'
};
mocks.proposeSchedule.mockResolvedValue(proposed);

	const response = await postSchedulesRoute({
	locals: { user: { id: 7, username: 'alice' } },
	request: new Request('http://localhost/api/schedules', {
method: 'POST',
body: JSON.stringify({
activity_id: 11,
proposed_time: '2026-06-01T12:00:00.000Z'
})
})
} as never);

expect(response.status).toBe(201);
	expect(mocks.proposeSchedule).toHaveBeenCalledWith({
activityId: 11,
proposedBy: 7,
proposedTime: expect.any(Date)
	});
expect(mocks.proposeSchedule.mock.calls[0]?.[0].proposedTime.toISOString()).toBe(
'2026-06-01T12:00:00.000Z'
);
	expect(mocks.emit).toHaveBeenCalledWith('scheduleProposed', proposed);
	expect(mocks.sendToPartner).toHaveBeenCalledWith({
		actorUserId: 7,
		type: 'schedule_proposed',
		payload: {
			title: 'New schedule proposal',
			body: 'A date has been proposed for 11',
			data: { scheduleId: 4 }
		}
	});
	await expect(response.json()).resolves.toEqual(proposed);
	});

it('POST /api/schedules returns 409 and does not emit on proposal conflict', async () => {
const errorMessage = 'Cannot propose schedule while existing schedule is accepted or completed';
mocks.proposeSchedule.mockRejectedValue(new Error(errorMessage));

const response = await postSchedulesRoute({
locals: { user: { id: 7, username: 'alice' } },
request: new Request('http://localhost/api/schedules', {
method: 'POST',
body: JSON.stringify({
activity_id: 11,
proposed_time: '2026-06-01T12:00:00.000Z'
})
})
} as never);

	expect(response.status).toBe(409);
	expect(mocks.emit).not.toHaveBeenCalled();
	expect(mocks.sendToPartner).not.toHaveBeenCalled();
	await expect(response.json()).resolves.toEqual({ error: errorMessage });
	});

it('POST /api/schedules returns 404 and does not emit when activity does not exist', async () => {
const missingActivityError = {
code: '23503',
constraint: 'schedules_activity_id_fkey'
};
mocks.proposeSchedule.mockRejectedValue(missingActivityError);

const response = await postSchedulesRoute({
locals: { user: { id: 7, username: 'alice' } },
request: new Request('http://localhost/api/schedules', {
method: 'POST',
body: JSON.stringify({
activity_id: 11,
proposed_time: '2026-06-01T12:00:00.000Z'
})
})
} as never);

	expect(response.status).toBe(404);
	expect(mocks.emit).not.toHaveBeenCalled();
	expect(mocks.sendToPartner).not.toHaveBeenCalled();
	await expect(response.json()).resolves.toEqual({ error: 'Activity not found' });
	});

	it('POST /api/schedules still returns 201 when partner notification fails', async () => {
		const proposed = {
			id: 4,
			activity_id: 11,
			proposed_by: 7,
			proposed_time: '2026-06-01T12:00:00.000Z',
			status: 'pending'
		};
		mocks.proposeSchedule.mockResolvedValue(proposed);
		mocks.sendToPartner.mockRejectedValue(new Error('push down'));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		try {
			const response = await postSchedulesRoute({
				locals: { user: { id: 7, username: 'alice' } },
				request: new Request('http://localhost/api/schedules', {
					method: 'POST',
					body: JSON.stringify({
						activity_id: 11,
						proposed_time: '2026-06-01T12:00:00.000Z'
					})
				})
			} as never);

			expect(response.status).toBe(201);
			expect(mocks.emit).toHaveBeenCalledWith('scheduleProposed', proposed);
			await expect(response.json()).resolves.toEqual(proposed);
		} finally {
			consoleErrorSpy.mockRestore();
		}
	});

it('PUT /api/schedules/[id] returns unauthorized when user is missing', async () => {
const response = await putScheduleRoute({
locals: { user: null },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'accept' })
})
} as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

it('PUT /api/schedules/[id] returns 400 for invalid schedule id', async () => {
const response = await putScheduleRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: 'nope' },
request: new Request('http://localhost/api/schedules/nope', {
method: 'PUT',
body: JSON.stringify({ action: 'accept' })
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid schedule id' });
});

it('PUT /api/schedules/[id] returns 400 for invalid body', async () => {
const response = await putScheduleRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'approve' })
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
});

	it('PUT /api/schedules/[id] accepts a schedule and emits scheduleConfirmed', async () => {
	mocks.acceptSchedule.mockResolvedValue({ id: 4 });

	const response = await putScheduleRoute({
	locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'accept' })
})
} as never);

	expect(response.status).toBe(200);
	expect(mocks.acceptSchedule).toHaveBeenCalledWith(4);
	expect(mocks.emit).toHaveBeenCalledWith('scheduleConfirmed', { id: 4 });
	expect(mocks.sendToPartner).toHaveBeenCalledWith({
		actorUserId: 7,
		type: 'schedule_accepted',
		payload: {
			title: 'Schedule accepted! 🎉',
			body: 'Your proposal was accepted.'
		}
	});
	await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('PUT /api/schedules/[id] accept writes calendar event ids for proposer and partner', async () => {
		const proposedTime = new Date('2026-06-02T15:00:00.000Z');
		mocks.acceptSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_time: proposedTime,
						activity_title: 'Picnic',
						duration_minutes: 90,
						proposed_by: 2,
						activity_created_by: 7
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }] })
			.mockResolvedValueOnce({ rows: [], rowCount: 1 });
		mocks.createCalendarEvent.mockResolvedValueOnce('evt-proposer').mockResolvedValueOnce('evt-partner');

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'accept' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.createCalendarEvent).toHaveBeenNthCalledWith(
			1,
			2,
			expect.objectContaining({
				summary: 'Picnic',
				start: proposedTime,
				end: new Date('2026-06-02T16:30:00.000Z')
			})
		);
		expect(mocks.createCalendarEvent).toHaveBeenNthCalledWith(
			2,
			7,
			expect.objectContaining({
				summary: 'Picnic'
			})
		);
		expect(mocks.query).toHaveBeenNthCalledWith(
			3,
			expect.stringContaining('UPDATE schedules SET'),
			['evt-proposer', 'evt-partner', 4]
		);
	});

	it('PUT /api/schedules/[id] accept syncs partner calendar for the one other user even when proposer created the activity', async () => {
		const proposedTime = new Date('2026-06-02T15:00:00.000Z');
		mocks.acceptSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_time: proposedTime,
						activity_title: 'Solo Walk',
						duration_minutes: 45,
						proposed_by: 2,
						activity_created_by: 2
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }] })
			.mockResolvedValueOnce({ rows: [], rowCount: 1 });
		mocks.createCalendarEvent.mockResolvedValueOnce('evt-proposer').mockResolvedValueOnce('evt-partner');

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'accept' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.createCalendarEvent).toHaveBeenNthCalledWith(
			1,
			2,
			expect.objectContaining({
				summary: 'Solo Walk',
				start: proposedTime,
				end: new Date('2026-06-02T15:45:00.000Z')
			})
		);
		expect(mocks.createCalendarEvent).toHaveBeenNthCalledWith(
			2,
			7,
			expect.objectContaining({
				summary: 'Solo Walk'
			})
		);
		expect(mocks.query).toHaveBeenNthCalledWith(
			3,
			expect.stringContaining('UPDATE schedules SET'),
			['evt-proposer', 'evt-partner', 4]
		);
	});

	it('PUT /api/schedules/[id] accept skips partner calendar sync when more than one other user exists', async () => {
		const proposedTime = new Date('2026-06-02T15:00:00.000Z');
		mocks.acceptSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_time: proposedTime,
						activity_title: 'Group Picnic',
						duration_minutes: 60,
						proposed_by: 2,
						activity_created_by: 2
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }, { id: 8 }] })
			.mockResolvedValueOnce({ rows: [], rowCount: 1 });
		mocks.createCalendarEvent.mockResolvedValueOnce('evt-proposer');

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'accept' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.createCalendarEvent).toHaveBeenCalledTimes(1);
		expect(mocks.query).toHaveBeenNthCalledWith(
			3,
			expect.stringContaining('UPDATE schedules SET'),
			['evt-proposer', null, 4]
		);
	});

it('PUT /api/schedules/[id] returns 404 and does not emit when accept makes no state change', async () => {
mocks.acceptSchedule.mockResolvedValue(null);

const response = await putScheduleRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'accept' })
})
} as never);

expect(response.status).not.toBe(200);
	expect(response.status).toBe(404);
	expect(mocks.acceptSchedule).toHaveBeenCalledWith(4);
	expect(mocks.emit).not.toHaveBeenCalled();
	expect(mocks.sendToPartner).not.toHaveBeenCalled();
	await expect(response.json()).resolves.toEqual({ error: 'Schedule not found' });
	});

	it('PUT /api/schedules/[id] accept still returns 200 when partner notification fails', async () => {
		mocks.acceptSchedule.mockResolvedValue({ id: 4 });
		mocks.sendToPartner.mockRejectedValue(new Error('push down'));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		try {
			const response = await putScheduleRoute({
				locals: { user: { id: 7, username: 'alice' } },
				params: { id: '4' },
				request: new Request('http://localhost/api/schedules/4', {
					method: 'PUT',
					body: JSON.stringify({ action: 'accept' })
				})
			} as never);

			expect(response.status).toBe(200);
			expect(mocks.emit).toHaveBeenCalledWith('scheduleConfirmed', { id: 4 });
			await expect(response.json()).resolves.toEqual({ ok: true });
		} finally {
			consoleErrorSpy.mockRestore();
		}
	});

	it('PUT /api/schedules/[id] declines a schedule and emits scheduleCancelled declined reason', async () => {
	mocks.declineSchedule.mockResolvedValue({ id: 4 });

	const response = await putScheduleRoute({
	locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'decline' })
})
} as never);

	expect(response.status).toBe(200);
	expect(mocks.declineSchedule).toHaveBeenCalledWith(4);
	expect(mocks.emit).toHaveBeenCalledWith('scheduleCancelled', { id: 4, reason: 'declined' });
	expect(mocks.sendToPartner).toHaveBeenCalledWith({
		actorUserId: 7,
		type: 'schedule_declined',
		payload: {
			title: 'Schedule declined',
			body: 'Your proposal was declined.'
		}
	});
	await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('PUT /api/schedules/[id] decline deletes calendar events when present', async () => {
		mocks.declineSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_by: 2,
						activity_created_by: 7,
						proposer_calendar_event_id: 'evt-proposer',
						partner_calendar_event_id: 'evt-partner'
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }] });

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'decline' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(2, 'evt-proposer');
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(7, 'evt-partner');
	});

	it('PUT /api/schedules/[id] decline deletes partner calendar event for the one other user', async () => {
		mocks.declineSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_by: 2,
						activity_created_by: 2,
						proposer_calendar_event_id: 'evt-proposer',
						partner_calendar_event_id: 'evt-partner'
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }] });

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'decline' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledTimes(2);
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(2, 'evt-proposer');
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(7, 'evt-partner');
	});

	it('PUT /api/schedules/[id] decline skips partner calendar deletion when partner identity is ambiguous', async () => {
		mocks.declineSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_by: 2,
						activity_created_by: 2,
						proposer_calendar_event_id: 'evt-proposer',
						partner_calendar_event_id: 'evt-partner'
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }, { id: 8 }] });

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'decline' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledTimes(1);
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(2, 'evt-proposer');
	});

it('PUT /api/schedules/[id] returns 404 and does not emit when decline makes no state change', async () => {
mocks.declineSchedule.mockResolvedValue(null);

const response = await putScheduleRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'decline' })
})
} as never);

expect(response.status).not.toBe(200);
	expect(response.status).toBe(404);
	expect(mocks.declineSchedule).toHaveBeenCalledWith(4);
	expect(mocks.emit).not.toHaveBeenCalled();
	expect(mocks.sendToPartner).not.toHaveBeenCalled();
	await expect(response.json()).resolves.toEqual({ error: 'Schedule not found' });
	});

	it('PUT /api/schedules/[id] decline still returns 200 when partner notification fails', async () => {
		mocks.declineSchedule.mockResolvedValue({ id: 4 });
		mocks.sendToPartner.mockRejectedValue(new Error('push down'));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		try {
			const response = await putScheduleRoute({
				locals: { user: { id: 7, username: 'alice' } },
				params: { id: '4' },
				request: new Request('http://localhost/api/schedules/4', {
					method: 'PUT',
					body: JSON.stringify({ action: 'decline' })
				})
			} as never);

			expect(response.status).toBe(200);
			expect(mocks.emit).toHaveBeenCalledWith('scheduleCancelled', { id: 4, reason: 'declined' });
			await expect(response.json()).resolves.toEqual({ ok: true });
		} finally {
			consoleErrorSpy.mockRestore();
		}
	});

	it('PUT /api/schedules/[id] cancels a schedule and emits scheduleCancelled cancelled reason', async () => {
	mocks.cancelSchedule.mockResolvedValue({ id: 4 });

	const response = await putScheduleRoute({
	locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'cancel' })
})
} as never);

	expect(response.status).toBe(200);
	expect(mocks.cancelSchedule).toHaveBeenCalledWith(4);
	expect(mocks.emit).toHaveBeenCalledWith('scheduleCancelled', { id: 4, reason: 'cancelled' });
	expect(mocks.sendToPartner).toHaveBeenCalledWith({
		actorUserId: 7,
		type: 'schedule_cancelled',
		payload: {
			title: 'Schedule cancelled',
			body: 'A scheduled activity was cancelled.'
		}
	});
	await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('PUT /api/schedules/[id] cancel deletes calendar events when present', async () => {
		mocks.cancelSchedule.mockResolvedValue({ id: 4 });
		mocks.query
			.mockResolvedValueOnce({
				rows: [
					{
						proposed_by: 2,
						activity_created_by: 7,
						proposer_calendar_event_id: 'evt-proposer',
						partner_calendar_event_id: 'evt-partner'
					}
				]
			})
			.mockResolvedValueOnce({ rows: [{ id: 7 }] });

		const response = await putScheduleRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '4' },
			request: new Request('http://localhost/api/schedules/4', {
				method: 'PUT',
				body: JSON.stringify({ action: 'cancel' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(2, 'evt-proposer');
		expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(7, 'evt-partner');
	});

it('PUT /api/schedules/[id] returns 404 and does not emit when cancel makes no state change', async () => {
mocks.cancelSchedule.mockResolvedValue(null);

const response = await putScheduleRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '4' },
request: new Request('http://localhost/api/schedules/4', {
method: 'PUT',
body: JSON.stringify({ action: 'cancel' })
})
} as never);

expect(response.status).not.toBe(200);
	expect(response.status).toBe(404);
	expect(mocks.cancelSchedule).toHaveBeenCalledWith(4);
	expect(mocks.emit).not.toHaveBeenCalled();
	expect(mocks.sendToPartner).not.toHaveBeenCalled();
	await expect(response.json()).resolves.toEqual({ error: 'Schedule not found' });
	});

	it('PUT /api/schedules/[id] cancel still returns 200 when partner notification fails', async () => {
		mocks.cancelSchedule.mockResolvedValue({ id: 4 });
		mocks.sendToPartner.mockRejectedValue(new Error('push down'));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		try {
			const response = await putScheduleRoute({
				locals: { user: { id: 7, username: 'alice' } },
				params: { id: '4' },
				request: new Request('http://localhost/api/schedules/4', {
					method: 'PUT',
					body: JSON.stringify({ action: 'cancel' })
				})
			} as never);

			expect(response.status).toBe(200);
			expect(mocks.emit).toHaveBeenCalledWith('scheduleCancelled', { id: 4, reason: 'cancelled' });
			await expect(response.json()).resolves.toEqual({ ok: true });
		} finally {
			consoleErrorSpy.mockRestore();
		}
	});

it('GET /api/schedules/upcoming returns unauthorized when user is missing', async () => {
const response = await getUpcomingScheduleRoute({
locals: { user: null }
} as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

	it('GET /api/schedules/upcoming returns upcoming schedule', async () => {
		const upcoming = { id: 13, activity_id: 7, status: 'accepted' };
		mocks.getUpcomingSchedule.mockResolvedValue(upcoming);

const response = await getUpcomingScheduleRoute({
locals: { user: { id: 7, username: 'alice' } }
} as never);

expect(response.status).toBe(200);
		expect(mocks.getUpcomingSchedule).toHaveBeenCalledTimes(1);
		await expect(response.json()).resolves.toEqual(upcoming);
	});

	it('GET /api/schedules/pending returns unauthorized when user is missing', async () => {
		const response = await getPendingSchedulesRoute({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/schedules/pending returns pending schedules for current user', async () => {
		const pending = [{ id: 4, status: 'pending' }];
		mocks.getPendingSchedules.mockResolvedValue(pending);

		const response = await getPendingSchedulesRoute({
			locals: { user: { id: 7, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.getPendingSchedules).toHaveBeenCalledWith(7);
		await expect(response.json()).resolves.toEqual(pending);
	});

	it('GET /api/schedules/outgoing returns unauthorized when user is missing', async () => {
		const response = await getOutgoingSchedulesRoute({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/schedules/outgoing returns outgoing schedules for current user', async () => {
		const outgoing = [{ id: 8, status: 'pending' }];
		mocks.getOutgoingSchedules.mockResolvedValue(outgoing);

		const response = await getOutgoingSchedulesRoute({
			locals: { user: { id: 9, username: 'bob' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.getOutgoingSchedules).toHaveBeenCalledWith(9);
		await expect(response.json()).resolves.toEqual(outgoing);
	});
});
