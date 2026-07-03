import { describe, expect, it, vi } from 'vitest';

const { POST } = await import('../../../routes/api/auth/logout/+server.js');

describe('logout route', () => {
	it('clears the auth cookie', async () => {
		const deleteMock = vi.fn();
		const response = await POST({
			cookies: {
				delete: deleteMock
			}
		} as never);

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ ok: true });
		expect(deleteMock).toHaveBeenCalledWith('tandem_token', {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: false
		});
	});
});
