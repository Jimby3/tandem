import { describe, expect, it } from 'vitest';
import type { Schedule } from '$lib/types.js';

const {
HOME_COUNTDOWN_FALLBACK_TITLE,
resolveDisplayedUpcoming,
toCountdownSchedule
} = await import('./home-page-state.js');

function buildSchedule(overrides: Partial<Schedule> = {}): Schedule {
return {
id: 9,
activity_id: 44,
activity_title: 'Movie Night',
proposed_by: 2,
proposed_time: new Date('2026-01-01T12:00:00.000Z'),
status: 'accepted',
proposer_calendar_event_id: null,
partner_calendar_event_id: null,
created_at: new Date('2026-01-01T10:00:00.000Z'),
...overrides
};
}

describe('home page state helpers', () => {
it('toCountdownSchedule provides a fallback title when activity_title is missing', () => {
const schedule = buildSchedule({ activity_title: undefined });

expect(toCountdownSchedule(schedule)).toEqual({
...schedule,
activity_title: HOME_COUNTDOWN_FALLBACK_TITLE
});
});

it('resolveDisplayedUpcoming keeps server fallback until client refresh succeeds', () => {
const initialUpcoming = buildSchedule({ id: 1 });

expect(resolveDisplayedUpcoming(initialUpcoming, null, false)).toEqual(initialUpcoming);
});

it('resolveDisplayedUpcoming uses client state after a successful refresh', () => {
const initialUpcoming = buildSchedule({ id: 1 });
const refreshedUpcoming = buildSchedule({ id: 2 });

expect(resolveDisplayedUpcoming(initialUpcoming, refreshedUpcoming, true)).toEqual(refreshedUpcoming);
expect(resolveDisplayedUpcoming(initialUpcoming, null, true)).toBeNull();
});
});
