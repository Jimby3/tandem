import { describe, expect, it } from 'vitest';

import { validateImportPayload } from './validate.js';

describe('import validation', () => {
	it('accepts valid export payload', () => {
		const payload = {
			version: 1,
			exported_at: new Date().toISOString(),
			activities: [],
			tags: [],
			scores: [],
			schedules: []
		};

		expect(() => validateImportPayload(payload)).not.toThrow();
	});

	it('rejects unknown version', () => {
		expect(() => validateImportPayload({ version: 999 })).toThrow();
	});

	it('accepts export payload ids when encoded as strings', () => {
		const payload = {
			version: 1,
			exported_at: new Date().toISOString(),
			activities: [
				{
					id: '5',
					title: 'Picnic',
					description: null,
					effort_level: 'medium',
					location_type: 'out',
					duration_minutes: 60,
					photo_url: null,
					status: 'ready',
					created_by_user_id: '1',
					tags: ['outdoors']
				}
			],
			tags: [{ id: '2', name: 'outdoors' }],
			scores: [{ activity_id: '5', user_id: '1', score: 8 }],
			schedules: [
				{
					id: '9',
					activity_id: '5',
					proposed_by: '1',
					proposed_time: new Date().toISOString(),
					status: 'pending'
				}
			]
		};

		expect(() => validateImportPayload(payload)).not.toThrow();
	});
});
