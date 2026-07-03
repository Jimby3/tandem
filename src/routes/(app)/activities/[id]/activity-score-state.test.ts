import { describe, expect, it } from 'vitest';
import type { Activity } from '$lib/types.js';

const { withFallbackMyScore } = await import('./activity-score-state.js');

function buildActivity(overrides: Partial<Activity> = {}): Activity {
	return {
		id: 1,
		title: 'Movie night',
		description: null,
		effort_level: 'low',
		location_type: 'home',
		status: 'scoring',
		created_by: 1,
		duration_minutes: null,
		photo_url: null,
		scheduled_for: null,
		completed_at: null,
		archived_at: null,
		created_at: new Date('2026-01-01T00:00:00.000Z'),
		updated_at: new Date('2026-01-01T00:00:00.000Z'),
		tags: [],
		avg_score: null,
		score_count: 0,
		my_score: null,
		partner_score: null,
		...overrides
	};
}

describe('activity score state', () => {
	it('applies fallback my_score when refreshed payload still has null my_score', () => {
		const refreshed = buildActivity({ my_score: null });
		const merged = withFallbackMyScore(refreshed, 8);

		expect(merged.my_score).toBe(8);
	});

	it('keeps non-null my_score from refreshed payload', () => {
		const refreshed = buildActivity({ my_score: 6 });
		const merged = withFallbackMyScore(refreshed, 8);

		expect(merged.my_score).toBe(6);
	});

	it('leaves my_score null when no fallback exists', () => {
		const refreshed = buildActivity({ my_score: null });
		const merged = withFallbackMyScore(refreshed, null);

		expect(merged.my_score).toBeNull();
	});
});
