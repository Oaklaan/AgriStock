// src/middleware/errorHandler.ts
import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger';

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    logger.warn('Request validation failed', { issues: err.issues });
    return res.status(400).json({
      error: err.issues[0]?.message || 'Invalid request',
      issues: err.issues,
    });
  }

  logger.error(err.message, { stack: err.stack });
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    error: status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
