import { describe, expect, it, vi } from 'vitest';
import { wireSocketLifecycle } from './layout-socket-lifecycle.js';

describe('app layout socket lifecycle', () => {
	it('wires connect to mount and disconnect to destroy', () => {
		const connectSocket = vi.fn();
		const disconnectSocket = vi.fn();
		const mountCallbacks: Array<() => void> = [];
		const destroyCallbacks: Array<() => void> = [];
		const onMount = vi.fn((callback: () => void) => {
			mountCallbacks.push(callback);
		});
		const onDestroy = vi.fn((callback: () => void) => {
			destroyCallbacks.push(callback);
		});

		wireSocketLifecycle({ onMount, onDestroy, connectSocket, disconnectSocket });

		expect(onMount).toHaveBeenCalledTimes(1);
		expect(onDestroy).toHaveBeenCalledTimes(1);
		expect(connectSocket).not.toHaveBeenCalled();
		expect(disconnectSocket).not.toHaveBeenCalled();

		mountCallbacks[0]?.();
		expect(connectSocket).toHaveBeenCalledTimes(1);

		destroyCallbacks[0]?.();
		expect(disconnectSocket).toHaveBeenCalledTimes(1);
	});
});
