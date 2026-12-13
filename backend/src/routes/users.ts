import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, requireRole } from '../middleware/auth';

export const usersRouter = Router();
usersRouter.use(authenticate, requireRole('ADMIN'));

usersRouter.get('/', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        warehouse: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(users);
  } catch (error) {
    next(error);
  }
});

usersRouter.get('/warehouses', async (_req, res, next) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    res.json(warehouses);
  } catch (error) {
    next(error);
  }
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(72)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, 'Password must be 72 bytes or fewer'),
  role: z.enum(['ADMIN', 'MANAGER', 'WAREHOUSE']),
  warehouseId: z.string().min(1).optional(),
}).superRefine((user, context) => {
  if (user.role !== 'ADMIN' && !user.warehouseId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['warehouseId'],
      message: 'A warehouse assignment is required for this role',
    });
  }
});

usersRouter.post('/', async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

    if (data.warehouseId) {
      const warehouse = await prisma.warehouse.findFirst({
        where: { id: data.warehouseId, isActive: true },
        select: { id: true },
      });
      if (!warehouse) return res.status(400).json({ error: 'Select an active warehouse' });
    }

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 12),
        role: data.role,
        warehouseId: data.warehouseId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        warehouse: { select: { id: true, name: true } },
      },
    });
    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
});
