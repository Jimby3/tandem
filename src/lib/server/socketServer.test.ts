import { beforeEach, describe, expect, it, vi } from 'vitest';

const { constructorSpy, onSpy } = vi.hoisted(() => ({
	constructorSpy: vi.fn(),
	onSpy: vi.fn()
}));

vi.mock('socket.io', () => {
	return {
		Server: class MockServer {
			constructor(server: unknown, options: unknown) {
				constructorSpy(server, options);
			}

			on = onSpy;
		}
	};
});

describe('socket server singleton', () => {
	beforeEach(() => {
		vi.resetModules();
		constructorSpy.mockClear();
		onSpy.mockClear();
		delete globalThis._tandemIO;
	});

	it('creates once and reuses global instance', async () => {
		const { getSocketServer } = await import('./socketServer.js');
		const httpServer = {} as never;

		const first = getSocketServer(httpServer);
		const second = getSocketServer(httpServer);

		expect(first).toBe(second);
		expect(constructorSpy).toHaveBeenCalledTimes(1);
		expect(onSpy).toHaveBeenCalledWith('connection', expect.any(Function));
	});
});
