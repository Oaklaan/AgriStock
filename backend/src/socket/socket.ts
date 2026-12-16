// src/socket/socket.ts
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';
import { logger } from '../middleware/logger';
import type http from 'http';

let io: Server;

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

export async function initSocket(httpServer: http.Server) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  // ── Redis adapter (required for multi-pod Kubernetes) ──
  try {
    const pubClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
    const subClient = pubClient.duplicate();
    const handleRedisError = (err: Error) => {
      logger.warn(`Redis connection error: ${err.message}`);
    };
    pubClient.on('error', handleRedisError);
    subClient.on('error', handleRedisError);
    await Promise.all([
      new Promise<void>(res => pubClient.once('ready', res)),
      new Promise<void>(res => subClient.once('ready', res)),
    ]);
    io.adapter(createAdapter(pubClient, subClient));
    logger.info('Socket.io Redis adapter connected');
  } catch (err) {
    logger.warn('Redis unavailable — Socket.io running without Redis adapter');
  }

  // ── JWT auth middleware ──────────────────────────────
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized: missing token'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as any;
      if (!payload.id || typeof payload.id !== 'string') {
        return next(new Error('Unauthorized: invalid token'));
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, email: true, role: true, warehouseId: true, isActive: true },
      });
      if (!user || !user.isActive) {
        return next(new Error('Unauthorized: inactive or missing account'));
      }
      if (user.role !== 'ADMIN' && !user.warehouseId) {
        return next(new Error('Unauthorized: account is not assigned to a warehouse'));
      }
      (socket as any).user = user;
      next();
    } catch {
      next(new Error('Unauthorized: invalid token'));
    }
  });

  // ── Connection handler ────────────────────────────────
  io.on('connection', (socket) => {
    const user = (socket as any).user;
    logger.info(`WS connected: ${user.email} (${user.role})`);

    // Admins receive global alerts; other roles only join their warehouse room.
    if (user.role === 'ADMIN') socket.join('ADMIN');
    if (user.warehouseId) socket.join(`warehouse:${user.warehouseId}`);

    socket.on('disconnect', (reason) => {
      logger.info(`WS disconnected: ${user.email} — ${reason}`);
    });
  });

  logger.info('Socket.io initialized');
  return io;
}
