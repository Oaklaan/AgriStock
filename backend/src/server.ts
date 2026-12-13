// src/server.ts — Entry point
import 'dotenv/config';
import http from 'http';
import app from './app';
import { initSocket } from './socket/socket';
import { logger } from './middleware/logger';

const PORT = process.env.PORT || 4000;

const httpServer = http.createServer(app);

// Attach Socket.io
initSocket(httpServer);

httpServer.listen(PORT, () => {
  logger.info(`🚀 AgriInventory API running on http://localhost:${PORT}`);
  logger.info(`📚 API docs: http://localhost:${PORT}/api-docs`);
  logger.info(`🌿 Environment: ${process.env.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  httpServer.close(() => process.exit(0));
});
