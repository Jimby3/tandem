import { beforeEach, describe, expect, it, vi } from 'vitest';

const { ioMock, connectMock, disconnectMock, listeners, socketFactory } = vi.hoisted(() => {
	const listeners: Record<string, (() => void) | undefined> = {};
	const connectMock = vi.fn();
	const disconnectMock = vi.fn();

	const socketFactory = () => {
		const socket = {
			connected: false,
			connect: connectMock,
			disconnect: disconnectMock,
			on: vi.fn((event: string, cb: () => void) => {
				listeners[event] = cb;
				return socket;
			})
		};

		connectMock.mockImplementation(() => {
			socket.connected = true;
			listeners.connect?.();
		});

		return socket;
	};

	const ioMock = vi.fn(() => socketFactory());

	return { ioMock, connectMock, disconnectMock, listeners, socketFactory };
});

vi.mock('$app/environment', () => ({
	browser: true
}));

vi.mock('socket.io-client', () => ({
	io: ioMock
}));

describe('socket store', () => {
	beforeEach(() => {
		vi.resetModules();
		ioMock.mockClear();
		connectMock.mockClear();
		disconnectMock.mockClear();
		listeners.connect = undefined;
		listeners.disconnect = undefined;
	});

	it('reuses a single socket instance', async () => {
		const { connectSocket } = await import('./socket.js');

		const first = connectSocket();
		const second = connectSocket();

		expect(first).toBe(second);
		expect(ioMock).toHaveBeenCalledTimes(1);
		expect(connectMock).toHaveBeenCalledTimes(1);
	});

	it('updates the store on connect and disconnect', async () => {
		const { socket, connectSocket } = await import('./socket.js');
		const values: Array<unknown> = [];
		const unsubscribe = socket.subscribe((value) => values.push(value));

		const instance = connectSocket();
		listeners.disconnect?.();

		expect(values[0]).toBeNull();
		expect(values).toContain(instance);
		expect(values.at(-1)).toBeNull();
		unsubscribe();
	});

	it('disconnects and clears the socket instance', async () => {
		const { connectSocket, disconnectSocket } = await import('./socket.js');

		connectSocket();
		disconnectSocket();
		connectSocket();

		expect(disconnectMock).toHaveBeenCalledTimes(1);
		expect(ioMock).toHaveBeenCalledTimes(2);
	});
});
