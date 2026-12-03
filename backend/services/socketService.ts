import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { verifyAuthToken } from '../middleware/auth.ts';

let ioInstance: SocketIOServer | null = null;

export function initSocketServer(
  httpServer: HttpServer,
  allowedOrigins: string[]
): SocketIOServer {
  ioInstance = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          allowedOrigins.includes(origin) ||
          origin.includes('localhost') ||
          origin.endsWith('.run.app')
        ) {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by Socket.IO CORS'));
      },
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : '';
    if (!token) {
      socket.data.authenticated = false;
      return next();
    }
    const user = verifyAuthToken(token);
    if (!user) {
      socket.data.authenticated = false;
      return next();
    }
    socket.data.authenticated = true;
    socket.data.user = user;
    next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.data.authenticated) {
      socket.join('authorized-operators');
    }

    socket.on('authenticate', (token: string) => {
      const user = typeof token === 'string' ? verifyAuthToken(token) : null;
      if (user) {
        socket.data.authenticated = true;
        socket.data.user = user;
        socket.join('authorized-operators');
      }
    });

    socket.on('camera:subscribe', (cameraId: string) => {
      if (socket.data.authenticated && typeof cameraId === 'string') {
        socket.join(`camera:${cameraId}`);
      }
    });
  });

  return ioInstance;
}

export function emitToAuthorized(event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to('authorized-operators').emit(event, payload);
}

export function emitSystemStatus(payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.emit('system:status', payload);
}
