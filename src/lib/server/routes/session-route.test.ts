import { describe, expect, it } from 'vitest';

const { GET } = await import('../../../routes/api/auth/session/+server.js');

describe('session route', () => {
	it('returns unauthorized when user is missing', async () => {
		const response = await GET({
			locals: {
				user: null
			}
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('returns the authenticated user', async () => {
		const response = await GET({
			locals: {
				user: {
					id: 7,
					username: 'alice'
				}
			}
		} as never);

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({
			user: {
				id: 7,
				username: 'alice'
			}
		});
	});
});
