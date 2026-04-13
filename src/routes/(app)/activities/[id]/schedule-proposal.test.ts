import { describe, expect, it } from 'vitest';

import { buildScheduleProposalPayload } from './schedule-proposal.js';

describe('schedule proposal helpers', () => {
	it('builds API payload from datetime-local value', () => {
		const proposedTime = '2026-03-15T09:30';

		expect(buildScheduleProposalPayload(12, proposedTime)).toEqual({
			activity_id: 12,
			proposed_time: new Date(proposedTime).toISOString()
		});
	});

	it('returns null when proposed time is empty', () => {
		expect(buildScheduleProposalPayload(12, '   ')).toBeNull();
	});

	it('returns null when proposed time is invalid', () => {
		expect(buildScheduleProposalPayload(12, 'not-a-date')).toBeNull();
	});
});
