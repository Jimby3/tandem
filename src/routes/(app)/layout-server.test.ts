import { describe, expect, it } from 'vitest';

const { load } = await import('./+layout.server.js');

describe('(app) layout server load', () => {
	it('redirects to /login when user is missing', () => {
		try {
			load({
				locals: {
					user: null
				}
			} as never);
			expect.unreachable('Expected redirect to be thrown');
		} catch (error) {
			expect(error).toMatchObject({ status: 303, location: '/login' });
		}
	});

	it('returns user when authenticated', () => {
		expect(
			load({
				locals: {
					user: { id: 1, username: 'alice' }
				}
			} as never)
		).toEqual({
			user: { id: 1, username: 'alice' }
		});
	});
});
