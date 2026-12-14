// src/routes/products.ts
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, requireRole, requireWarehouseAssignment, AuthRequest } from '../middleware/auth';
import { checkAndEmitAlerts } from '../socket/alertService';
import { getIO } from '../socket/socket';

export const productsRouter = Router();
productsRouter.use(authenticate);
productsRouter.use(requireWarehouseAssignment);

// ── GET /api/v1/products ──────────────────────────────
// Supports: ?search= &categoryId= &warehouseId= &lowStock=true &page= &limit=
productsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const {
      search, categoryId, supplierId, warehouseId,
      lowStock, page = '1', limit = '50',
    } = req.query as Record<string, string>;

    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { isActive: true };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (categoryId)  where.categoryId  = categoryId;
    if (supplierId)  where.supplierId  = supplierId;
    if (req.user!.role === 'ADMIN') {
      if (warehouseId) where.warehouseId = warehouseId;
    } else {
      where.warehouseId = req.user!.warehouseId!;
    }
    if (lowStock === 'true') {
      where.qtyOnHand = { lte: prisma.product.fields.reorderPoint };
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          supplier:  { select: { id: true, name: true } },
          warehouse: { select: { id: true, name: true } },
        },
        skip,
        take: Number(limit),
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.product.count({ where }),
    ]);

    res.json({ data: products, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
});

productsRouter.get('/options', requireRole('ADMIN', 'MANAGER'), async (req: AuthRequest, res, next) => {
  try {
    const [categories, suppliers, warehouses] = await Promise.all([
      prisma.category.findMany({ orderBy: { name: 'asc' } }),
      prisma.supplier.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      prisma.warehouse.findMany({
        where: {
          isActive: true,
          ...(req.user!.role === 'ADMIN' ? {} : { id: req.user!.warehouseId! }),
        },
        orderBy: { name: 'asc' },
      }),
    ]);
    res.json({ categories, suppliers, warehouses });
  } catch (err) { next(err); }
});

// ── GET /api/v1/products/:id ──────────────────────────
productsRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const product = await prisma.product.findUnique({
      where: {
        id: req.params.id,
        ...(req.user!.role === 'ADMIN' ? {} : { warehouseId: req.user!.warehouseId! }),
      },
      include: {
        category: true, supplier: true, warehouse: true,
        transactions: { take: 10, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) { next(err); }
});

// ── POST /api/v1/products ─────────────────────────────
const createSchema = z.object({
  sku: z.string().min(3).max(50),
  name: z.string().min(2).max(200),
  description: z.string().optional(),
  categoryId: z.string().uuid(),
  supplierId: z.string().min(1),
  warehouseId: z.string().min(1),
  unitOfMeasure: z.string().min(1),
  qtyOnHand: z.number().min(0).default(0),
  reorderPoint: z.number().min(0).default(0),
  reorderQty: z.number().min(0).default(0),
  unitCost: z.number().min(0).default(0),
  sellingPrice: z.number().min(0).default(0),
});

productsRouter.post('/', requireRole('ADMIN', 'MANAGER'), async (req: AuthRequest, res, next) => {
  try {
    const data = createSchema.parse(req.body);
    if (req.user!.role !== 'ADMIN') data.warehouseId = req.user!.warehouseId!;
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({ data });
      if (data.qtyOnHand > 0) {
        await tx.transaction.create({
          data: {
            productId: created.id,
            type: 'INBOUND',
            quantity: data.qtyOnHand,
            qtyBefore: 0,
            qtyAfter: data.qtyOnHand,
            unitCost: data.unitCost,
            performedBy: req.user!.id,
            notes: 'Opening stock',
          },
        });
      }
      return created;
    });
    res.status(201).json(product);
  } catch (err) { next(err); }
});

// ── PUT /api/v1/products/:id/stock ────────────────────
const stockSchema = z.object({
  type: z.enum(['INBOUND', 'OUTBOUND', 'ADJUSTMENT', 'RETURN', 'DAMAGED']),
  quantity: z.number().min(0),
  notes: z.string().optional(),
}).superRefine(({ type, quantity }, context) => {
  if (type === 'ADJUSTMENT' ? quantity < 0 : quantity <= 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['quantity'],
      message: type === 'ADJUSTMENT' ? 'Counted stock cannot be negative' : 'Quantity must be greater than zero',
    });
  }
});

productsRouter.put('/:id/stock', requireRole('ADMIN', 'MANAGER', 'WAREHOUSE'), async (req: AuthRequest, res, next) => {
  try {
    const { type, quantity, notes } = stockSchema.parse(req.body);

    let updated;
    try {
      updated = await prisma.$transaction(async (tx) => {
        const product = await tx.product.findFirst({
          where: {
            id: req.params.id,
            ...(req.user!.role === 'ADMIN' ? {} : { warehouseId: req.user!.warehouseId! }),
          },
        });
        if (!product) {
          const error = new Error('Product not found') as Error & { statusCode: number };
          error.statusCode = 404;
          throw error;
        }

        const qtyBefore = Number(product.qtyOnHand);
        const delta = type === 'ADJUSTMENT'
          ? quantity - qtyBefore
          : ['INBOUND', 'RETURN'].includes(type) ? quantity : -quantity;
        const qtyAfter = type === 'ADJUSTMENT' ? quantity : qtyBefore + delta;
        if (qtyAfter < 0) {
          const error = new Error('Not enough stock for this movement') as Error & { statusCode: number };
          error.statusCode = 409;
          throw error;
        }
        if (type === 'ADJUSTMENT' && delta === 0) {
          const error = new Error('Counted stock matches the current stock') as Error & { statusCode: number };
          error.statusCode = 400;
          throw error;
        }

        const result = await tx.product.update({
          where: { id: product.id },
          data: { qtyOnHand: qtyAfter },
        });
        await tx.transaction.create({
          data: {
            productId: product.id,
            type,
            quantity: type === 'ADJUSTMENT' ? Math.abs(delta) : quantity,
            qtyBefore,
            qtyAfter,
            performedBy: req.user!.id,
            notes,
          },
        });
        return result;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2034') {
        return res.status(409).json({ error: 'Stock changed during this update. Refresh and try again.' });
      }
      throw error;
    }

    // Fire WebSocket alert if stock is low/out
    await checkAndEmitAlerts(getIO(), updated);

    res.json(updated);
  } catch (err) { next(err); }
});

// ── DELETE /api/v1/products/:id ───────────────────────
productsRouter.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await prisma.product.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });
    res.json({ message: 'Product archived successfully' });
  } catch (err) { next(err); }
});
