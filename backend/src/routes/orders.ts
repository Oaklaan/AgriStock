// src/routes/orders.ts
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, requireRole, requireWarehouseAssignment, AuthRequest } from '../middleware/auth';

export const ordersRouter = Router();
ordersRouter.use(authenticate);
ordersRouter.use(requireWarehouseAssignment);

// GET /api/v1/orders
ordersRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const { status, type, page = '1', limit = '20' } = req.query as Record<string, string>;
    const where: any = {};
    if (status) where.status = status;
    if (type)   where.type   = type;
    if (req.user!.role !== 'ADMIN') {
      where.items = { some: { product: { warehouseId: req.user!.warehouseId! } } };
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        supplier: { select: { id: true, name: true } },
        createdByUser: { select: { id: true, name: true } },
        items: {
          ...(req.user!.role === 'ADMIN' ? {} : { where: { product: { warehouseId: req.user!.warehouseId! } } }),
          include: { product: { select: { id: true, name: true, sku: true } } },
        },
      },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (err) { next(err); }
});

// POST /api/v1/orders
const createOrderSchema = z.object({
  type: z.enum(['PURCHASE', 'SALES']),
  supplierId: z.string().min(1).optional(),
  notes: z.string().optional(),
  expectedAt: z.string().datetime().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().positive(),
    unitPrice: z.number().min(0),
  })).min(1),
}).superRefine((order, context) => {
  if (order.type === 'PURCHASE' && !order.supplierId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['supplierId'],
      message: 'A supplier is required for purchase orders',
    });
  }
});

ordersRouter.post('/', requireRole('ADMIN', 'MANAGER'), async (req: AuthRequest, res, next) => {
  try {
    const data = createOrderSchema.parse(req.body);
    if (req.user!.role !== 'ADMIN') {
      const warehouseProducts = await prisma.product.findMany({
        where: {
          id: { in: data.items.map((item) => item.productId) },
          warehouseId: req.user!.warehouseId!,
          isActive: true,
        },
        select: { id: true },
      });
      if (warehouseProducts.length !== new Set(data.items.map((item) => item.productId)).size) {
        return res.status(403).json({ error: 'Orders can only include active products from your assigned warehouse' });
      }
    }

    const orderNumber = `ORD-${Date.now()}`;
    const totalAmount = data.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

    const order = await prisma.order.create({
      data: {
        orderNumber,
        type: data.type,
        supplierId: data.supplierId,
        createdBy: req.user!.id,
        totalAmount,
        notes: data.notes,
        expectedAt: data.expectedAt ? new Date(data.expectedAt) : undefined,
        items: { create: data.items },
      },
      include: { items: true },
    });

    res.status(201).json(order);
  } catch (err) { next(err); }
});
