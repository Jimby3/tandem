import { describe, expect, it } from 'vitest';
import type { DecisionItem, DecisionModeServer, DecisionSession } from './types.js';

describe('decision-related shared types', () => {
	it('supports a decision item and session shape', () => {
		const item: DecisionItem = {
			id: 1,
			session_id: 10,
			mode: 'activities',
			item_id: 99,
			item_data: { title: 'Picnic' },
			round: 1,
			votes: 0,
			eliminated: false
		};

		const session: DecisionSession = {
			id: 10,
			mode: 'activities',
			filters: { effort_level: 'low' },
			status: 'active',
			winner_data: null,
			created_at: new Date('2026-01-01T00:00:00.000Z'),
			items: [item]
		};

		expect(session.items[0].item_data).toEqual({ title: 'Picnic' });
		expect(session.status).toBe('active');
	});

	it('supports a decision mode server contract', async () => {
		const mode: DecisionModeServer = {
			type: 'activities',
			label: 'Activities',
			async fetchItems() {
				return [
					{
						mode: 'activities',
						item_id: 123,
						item_data: { title: 'Hike' },
						round: 1,
						votes: 0,
						eliminated: false
					}
				];
			},
			async onWinner() {}
		};

		const items = await mode.fetchItems({});
		expect(items).toHaveLength(1);
		expect(items[0].mode).toBe('activities');
	});
});
