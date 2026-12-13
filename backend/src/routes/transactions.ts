// src/routes/transactions.ts
import { Router } from 'express';
import { prisma } from '../db';
import { authenticate, requireWarehouseAssignment, AuthRequest } from '../middleware/auth';

export const transactionsRouter = Router();
transactionsRouter.use(authenticate);
transactionsRouter.use(requireWarehouseAssignment);

// GET /api/v1/transactions?productId=&type=&page=&limit=
transactionsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const { productId, type, page = '1', limit = '50' } = req.query as Record<string, string>;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = {};
    if (productId) where.productId = productId;
    if (type)      where.type = type;
    if (req.user!.role !== 'ADMIN') {
      where.product = { warehouseId: req.user!.warehouseId! };
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, sku: true } },
          user:    { select: { id: true, name: true } },
        },
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.transaction.count({ where }),
    ]);

    res.json({ data: transactions, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
});
