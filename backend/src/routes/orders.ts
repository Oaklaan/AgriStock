// src/routes/orders.ts
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, requireRole, requireWarehouseAssignment, AuthRequest } from '../middleware/auth';
import { checkAndEmitAlerts } from '../socket/alertService';
import { getIO } from '../socket/socket';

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

// POST /api/v1/orders/:id/complete
ordersRouter.post('/:id/complete', requireRole('ADMIN', 'MANAGER'), async (req: AuthRequest, res, next) => {
  try {
    const updatedProducts = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: req.params.id },
        include: { items: { include: { product: true } } },
      });
      if (!order) {
        const error = new Error('Order not found') as Error & { statusCode: number };
        error.statusCode = 404;
        throw error;
      }
      if (order.status === 'COMPLETED') {
        const error = new Error('Order is already completed') as Error & { statusCode: number };
        error.statusCode = 409;
        throw error;
      }
      if (order.status === 'CANCELLED') {
        const error = new Error('Cancelled orders cannot be completed') as Error & { statusCode: number };
        error.statusCode = 409;
        throw error;
      }
      if (req.user!.role !== 'ADMIN' && order.items.some(
        (item: { product: { warehouseId: string } }) => item.product.warehouseId !== req.user!.warehouseId
      )) {
        const error = new Error('Orders can only be completed for products from your assigned warehouse') as Error & { statusCode: number };
        error.statusCode = 403;
        throw error;
      }

      const products = [];
      for (const item of order.items) {
        const product = await tx.product.findFirst({
          where: {
            id: item.productId,
            ...(req.user!.role === 'ADMIN' ? {} : { warehouseId: req.user!.warehouseId! }),
          },
        });
        if (!product) {
          const error = new Error('An order product is no longer available in this warehouse') as Error & { statusCode: number };
          error.statusCode = 409;
          throw error;
        }

        const qtyBefore = new Prisma.Decimal(product.qtyOnHand);
        const quantity = new Prisma.Decimal(item.quantity);
        const qtyAfter = order.type === 'PURCHASE'
          ? qtyBefore.plus(quantity)
          : qtyBefore.minus(quantity);
        if (qtyAfter.lessThan(0)) {
          const error = new Error(`Not enough stock to complete sales order for ${product.name}`) as Error & { statusCode: number };
          error.statusCode = 409;
          throw error;
        }

        const updated = await tx.product.update({
          where: { id: product.id },
          data: { qtyOnHand: qtyAfter },
        });
        await tx.transaction.create({
          data: {
            productId: product.id,
            type: order.type === 'PURCHASE' ? 'INBOUND' : 'OUTBOUND',
            quantity,
            qtyBefore,
            qtyAfter,
            unitCost: item.unitPrice,
            orderId: order.id,
            performedBy: req.user!.id,
            notes: `Order ${order.orderNumber} completed`,
          },
        });
        products.push(updated);
      }

      await tx.order.update({
        where: { id: order.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      return products;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await Promise.all(updatedProducts.map((product) => checkAndEmitAlerts(getIO(), product)));
    res.json({ message: 'Order completed and inventory updated' });
  } catch (err) {
    if ((err as { code?: string }).code === 'P2034') {
      return res.status(409).json({ error: 'Order or stock changed during completion. Refresh and try again.' });
    }
    next(err);
  }
});
