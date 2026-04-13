import { describe, expect, it } from 'vitest';

import { formatVapidEnvLines, renderVapidInstructions } from './vapid-env.js';

describe('vapid env helpers', () => {
	it('formats env lines from key values', () => {
		const lines = formatVapidEnvLines({
			publicKey: 'public-key',
			privateKey: 'private-key',
			subject: 'mailto:test@example.com'
		});

		expect(lines).toEqual([
			'VAPID_PUBLIC_KEY=public-key',
			'VAPID_PRIVATE_KEY=private-key',
			'VAPID_SUBJECT=mailto:test@example.com'
		]);
	});

	it('renders copy-ready instructions', () => {
		expect(
			renderVapidInstructions({
				publicKey: 'public-key',
				privateKey: 'private-key',
				subject: 'mailto:test@example.com'
			})
		).toContain('VAPID_PRIVATE_KEY=private-key');
	});
});
