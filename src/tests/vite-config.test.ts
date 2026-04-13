import { describe, expect, it, vi } from 'vitest';
import { socketIoDevPlugin } from '../../vite.config';

describe('socketIoDevPlugin', () => {
	it('attaches and cleans up socket server on http close', () => {
		const closeMock = vi.fn();
		const getSocketServerMock = vi.fn(() => ({ close: closeMock }));
		const plugin = socketIoDevPlugin(getSocketServerMock as never);

		let closeHandler: (() => void) | undefined;
		const httpServer = {
			once: vi.fn((event: string, handler: () => void) => {
				if (event === 'close') {
					closeHandler = handler;
				}
			})
		};

		plugin.configureServer?.({ httpServer } as never);

		expect(getSocketServerMock).toHaveBeenCalledWith(httpServer);
		expect(httpServer.once).toHaveBeenCalledWith('close', expect.any(Function));
		expect(closeHandler).toBeTypeOf('function');

		closeHandler?.();

		expect(closeMock).toHaveBeenCalledTimes(1);
		expect(globalThis._tandemIO).toBeUndefined();
	});

	it('does nothing when http server is unavailable', () => {
		const getSocketServerMock = vi.fn();
		const plugin = socketIoDevPlugin(getSocketServerMock as never);

		plugin.configureServer?.({ httpServer: undefined } as never);

		expect(getSocketServerMock).not.toHaveBeenCalled();
	});
});
