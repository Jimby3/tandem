import { Server } from 'socket.io';

/** Map of userId (string) -> socketId (string) */
const userSockets = new Map();

/**
 * Initialise Socket.io on the given HTTP server.
 * Returns { io, userSockets }.
 */
export function initSocketIO(httpServer, corsOrigin = '*') {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`[socket.io] client connected: ${socket.id}`);

    // Client sends { userId } to associate their identity with this socket.
    socket.on('identify', ({ userId } = {}) => {
      if (userId) {
        userSockets.set(String(userId), socket.id);
        console.log(`[socket.io] identified userId=${userId} -> socketId=${socket.id}`);
      }
    });

    socket.on('disconnect', () => {
      // Remove any userId mapping that pointed to this socket.
      for (const [userId, socketId] of userSockets.entries()) {
        if (socketId === socket.id) {
          userSockets.delete(userId);
          console.log(`[socket.io] cleaned up userId=${userId} on disconnect`);
          break;
        }
      }
    });
  });

  return { io, userSockets };
}

/**
 * Emit an event to a specific user (if they are currently connected).
 * @param {import('socket.io').Server} io
 * @param {Map<string,string>} userSockets
 * @param {string|number} userId
 * @param {string} event
 * @param {*} data
 */
export function broadcastToUser(io, userSockets, userId, event, data) {
  const socketId = userSockets.get(String(userId));
  if (socketId) {
    io.to(socketId).emit(event, data);
  }
}

/**
 * Emit an event to every connected client.
 * @param {import('socket.io').Server} io
 * @param {string} event
 * @param {*} data
 */
export function broadcastToAll(io, event, data) {
  io.emit(event, data);
}
