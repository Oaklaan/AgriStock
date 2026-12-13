// src/routes/auth.ts
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db';

export const authRouter = Router();
const googleClient = new OAuth2Client();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});
authRouter.use(['/login', '/register', '/google'], authRateLimit);

const loginSchema = z.object({
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
  password: z.string().min(6),
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(72)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'Password must be 72 bytes or fewer'),
  warehouseId: z.string().min(1),
});

const googleLoginSchema = z.object({
  credential: z.string().min(1).max(10_000),
  warehouseId: z.string().min(1).optional(),
});

function createAuthResponse(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  warehouseId: string | null;
}) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    warehouseId: user.warehouseId,
  };
  const token = jwt.sign(payload, process.env.JWT_SECRET!, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
  });
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      warehouseId: user.warehouseId,
    },
  };
}

authRouter.get('/providers', (_req, res) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null });
});

authRouter.get('/registration-options', async (_req, res, next) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    res.json({ warehouses });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const warehouse = await prisma.warehouse.findFirst({
      where: { id: data.warehouseId, isActive: true },
      select: { id: true },
    });
    if (!warehouse) return res.status(400).json({ error: 'Select an active warehouse' });

    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) return res.status(409).json({ error: 'An account with this email already exists' });

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 12),
        role: 'WAREHOUSE',
        warehouseId: warehouse.id,
      },
      select: { id: true, name: true, email: true, role: true, warehouseId: true, isActive: true },
    });
    res.status(201).json(createAuthResponse(user));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/google', async (req, res, next) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ error: 'Google sign-in is not configured' });
    }

    const data = googleLoginSchema.parse(req.body);
    let googlePayload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: data.credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      googlePayload = ticket.getPayload();
    } catch {
      return res.status(401).json({ error: 'Google credential is invalid or expired' });
    }

    if (!googlePayload?.sub || !googlePayload.email || !googlePayload.email_verified) {
      return res.status(401).json({ error: 'Google account must have a verified email address' });
    }

    let user = await prisma.user.findUnique({ where: { email: googlePayload.email.toLowerCase() } });
    if (user && !user.isActive) {
      return res.status(403).json({ error: 'This account is inactive. Contact an administrator.' });
    }

    if (!user) {
      if (!data.warehouseId) {
        return res.status(400).json({
          error: 'Choose a warehouse to create your account',
          code: 'WAREHOUSE_REQUIRED',
        });
      }
      const warehouse = await prisma.warehouse.findFirst({
        where: { id: data.warehouseId, isActive: true },
        select: { id: true },
      });
      if (!warehouse) return res.status(400).json({ error: 'Select an active warehouse' });

      user = await prisma.user.create({
        data: {
          name: googlePayload.name?.trim() || googlePayload.email.split('@')[0],
          email: googlePayload.email.toLowerCase(),
          passwordHash: await bcrypt.hash(randomBytes(48).toString('hex'), 12),
          role: 'WAREHOUSE',
          warehouseId: warehouse.id,
        },
      });
    }

    res.json(createAuthResponse(user));
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/login
authRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    res.json(createAuthResponse(user));
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/auth/me
authRouter.get('/me', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const payload = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET!) as any;
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, name: true, email: true, role: true, warehouseId: true, isActive: true },
    });
    if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid token' });
    res.json(user);
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});
