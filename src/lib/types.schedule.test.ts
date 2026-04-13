import { describe, expect, it } from 'vitest';
import type { Schedule } from './types.js';

describe('schedule shared types', () => {
	it('supports a pending schedule shape', () => {
		const schedule: Schedule = {
			id: 1,
			activity_id: 22,
			proposed_by: 3,
			proposed_time: new Date('2026-04-07T12:30:00.000Z'),
			status: 'pending',
			proposer_calendar_event_id: null,
			partner_calendar_event_id: null,
			created_at: new Date('2026-04-07T10:00:00.000Z')
		};

		expect(schedule.status).toBe('pending');
		expect(schedule.proposed_time.toISOString()).toBe('2026-04-07T12:30:00.000Z');
	});

	it('supports accepted schedule calendar event ids', () => {
		const schedule: Schedule = {
			id: 2,
			activity_id: 23,
			proposed_by: 4,
			proposed_time: new Date('2026-04-08T09:00:00.000Z'),
			status: 'accepted',
			proposer_calendar_event_id: 'prop-evt-123',
			partner_calendar_event_id: 'partner-evt-456',
			created_at: new Date('2026-04-07T10:30:00.000Z')
		};

		expect(schedule.status).toBe('accepted');
		expect(schedule.proposer_calendar_event_id).toBe('prop-evt-123');
		expect(schedule.partner_calendar_event_id).toBe('partner-evt-456');
	});

	it('supports optional activity title metadata', () => {
		const schedule: Schedule = {
			id: 3,
			activity_id: 24,
			activity_title: 'Sunset walk',
			proposed_by: 5,
			proposed_time: new Date('2026-04-09T18:15:00.000Z'),
			status: 'pending',
			proposer_calendar_event_id: null,
			partner_calendar_event_id: null,
			created_at: new Date('2026-04-08T10:30:00.000Z')
		};

		expect(schedule.activity_title).toBe('Sunset walk');
	});
});
