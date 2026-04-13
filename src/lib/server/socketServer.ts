import { Server as SocketIOServer } from 'socket.io';

declare global {
	var _tandemIO: SocketIOServer | undefined;
}

type SocketServerTarget = ConstructorParameters<typeof SocketIOServer>[0];

export function getSocketServer(httpServer: SocketServerTarget): SocketIOServer {
	if (!globalThis._tandemIO) {
		const io = new SocketIOServer(httpServer, {
			cors: { origin: '*' }
		});

		io.on('connection', (socket) => {
			console.log('[socket.io] connected:', socket.id);
			socket.on('disconnect', () => {
				console.log('[socket.io] disconnected:', socket.id);
			});
		});

		globalThis._tandemIO = io;
	}

	return globalThis._tandemIO;
}
