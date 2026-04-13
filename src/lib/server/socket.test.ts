import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('server socket emit', () => {
	beforeEach(() => {
		vi.resetModules();
		delete globalThis._tandemIO;
	});

	it('is a no-op when socket server is unavailable', async () => {
		const { emit } = await import('./socket.js');

		expect(() => emit('activityCreated', { id: 'activity-1' })).not.toThrow();
	});

	it('forwards event and payload to socket server when available', async () => {
		const ioEmitMock = vi.fn();
		globalThis._tandemIO = { emit: ioEmitMock } as never;
		const { emit } = await import('./socket.js');
		const payload = { id: 'activity-1', roomId: 'room-1' };

		emit('activityUpdated', payload);

		expect(ioEmitMock).toHaveBeenCalledWith('activityUpdated', payload);
	});
});
