import { browser } from '$app/environment';
import { io, type Socket } from 'socket.io-client';
import { readable, writable, type Readable } from 'svelte/store';

type SocketStore = {
	subscribe: Readable<Socket | null>['subscribe'];
	connectSocket: () => Socket | null;
	disconnectSocket: () => void;
};

function createSocketStore(): SocketStore {
	const { subscribe, set } = writable<Socket | null>(null);
	let socketInstance: Socket | null = null;

	function connectSocket() {
		if (!browser) {
			return null;
		}

		if (!socketInstance) {
			socketInstance = io({
				autoConnect: false,
				reconnectionDelay: 1000
			});

			socketInstance.on('connect', () => {
				console.log('Socket connected');
				set(socketInstance);
			});

			socketInstance.on('disconnect', () => {
				console.log('Socket disconnected');
				set(null);
			});
		}

		if (!socketInstance.connected) {
			socketInstance.connect();
		}

		return socketInstance;
	}

	function disconnectSocket() {
		if (!socketInstance) {
			return;
		}

		socketInstance.disconnect();
		socketInstance = null;
		set(null);
	}

	return {
		subscribe,
		connectSocket,
		disconnectSocket
	};
}

const serverSocketStore: SocketStore = {
	subscribe: readable<Socket | null>(null).subscribe,
	connectSocket: () => null,
	disconnectSocket: () => {}
};

export const socket = browser ? createSocketStore() : serverSocketStore;
export const connectSocket = () => socket.connectSocket();
export const disconnectSocket = () => socket.disconnectSocket();
