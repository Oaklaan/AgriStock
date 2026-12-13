// src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';

export interface AuthRequest extends Request {
  user?: { id: string; email: string; role: string; warehouseId: string | null };
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  let payload: jwt.JwtPayload;
  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET!);
    if (typeof verified === 'string' || typeof verified.id !== 'string') {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    payload = verified;
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, email: true, role: true, warehouseId: true, isActive: true },
    });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    // Use current permissions from the database so role changes and deactivation
    // take effect immediately instead of waiting for the JWT to expire.
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      warehouseId: user.warehouseId,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

export function requireWarehouseAssignment(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== 'ADMIN' && !req.user?.warehouseId) {
    return res.status(403).json({ error: 'Your account is not assigned to a warehouse' });
  }
  next();
}
