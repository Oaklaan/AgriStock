// src/routes/analytics.ts
import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { authenticate, requireWarehouseAssignment, AuthRequest } from '../middleware/auth';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);
analyticsRouter.use(requireWarehouseAssignment);

// GET /api/v1/analytics/dashboard — KPI summary cards
analyticsRouter.get('/dashboard', async (req: AuthRequest, res, next) => {
  try {
    const productWhere: Prisma.ProductWhereInput = {
      isActive: true,
      ...(req.user!.role === 'ADMIN' ? {} : { warehouseId: req.user!.warehouseId! }),
    };
    const orderWhere: Prisma.OrderWhereInput = req.user!.role === 'ADMIN'
      ? { status: { in: ['PENDING', 'CONFIRMED'] } }
      : {
          status: { in: ['PENDING', 'CONFIRMED'] as const },
          items: { some: { product: { warehouseId: req.user!.warehouseId! } } },
        };

    const [totalProducts, lowStockCount, outOfStockCount, totalOrders] = await Promise.all([
      prisma.product.count({ where: productWhere }),
      prisma.product.count({
        where: { ...productWhere, qtyOnHand: { gt: 0, lte: prisma.product.fields.reorderPoint } },
      }),
      prisma.product.count({ where: { ...productWhere, qtyOnHand: { lte: 0 } } }),
      prisma.order.count({ where: orderWhere }),
    ]);

    // Total inventory value
    const products = await prisma.product.findMany({
      where: productWhere,
      select: { qtyOnHand: true, unitCost: true },
    });
    const inventoryValue = products.reduce(
      (sum, p) => sum + Number(p.qtyOnHand) * Number(p.unitCost), 0
    );

    res.json({ totalProducts, lowStockCount, outOfStockCount, totalOrders, inventoryValue });
  } catch (err) { next(err); }
});

// GET /api/v1/analytics/stock-by-category
analyticsRouter.get('/stock-by-category', async (req: AuthRequest, res, next) => {
  try {
    const result = await prisma.product.groupBy({
      by: ['categoryId'],
      where: {
        isActive: true,
        ...(req.user!.role === 'ADMIN' ? {} : { warehouseId: req.user!.warehouseId! }),
      },
      _sum: { qtyOnHand: true },
      _count: { id: true },
    });

    const categories = await prisma.category.findMany();
    const data = result.map(r => ({
      category: categories.find(c => c.id === r.categoryId)?.name || 'Unknown',
      totalQty: Number(r._sum.qtyOnHand || 0),
      productCount: r._count.id,
    }));

    res.json(data);
  } catch (err) { next(err); }
});

// GET /api/v1/analytics/transactions-trend — last 30 days
analyticsRouter.get('/transactions-trend', async (req: AuthRequest, res, next) => {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const transactions = await prisma.transaction.findMany({
      where: {
        createdAt: { gte: since },
        ...(req.user!.role === 'ADMIN' ? {} : { product: { warehouseId: req.user!.warehouseId! } }),
      },
      select: { type: true, quantity: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    // Group by day
    const byDay: Record<string, { inbound: number; outbound: number }> = {};
    for (const t of transactions) {
      const day = t.createdAt.toISOString().slice(0, 10);
      if (!byDay[day]) byDay[day] = { inbound: 0, outbound: 0 };
      if (t.type === 'INBOUND' || t.type === 'RETURN') byDay[day].inbound += Number(t.quantity);
      else byDay[day].outbound += Number(t.quantity);
    }

    res.json(Object.entries(byDay).map(([date, vals]) => ({ date, ...vals })));
  } catch (err) { next(err); }
});

// GET /api/v1/analytics/low-stock-products
analyticsRouter.get('/low-stock', async (req: AuthRequest, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        qtyOnHand: { lte: prisma.product.fields.reorderPoint },
        ...(req.user!.role === 'ADMIN' ? {} : { warehouseId: req.user!.warehouseId! }),
      },
      include: { category: { select: { name: true } }, supplier: { select: { name: true } } },
      orderBy: { qtyOnHand: 'asc' },
      take: 20,
    });
    res.json(products);
  } catch (err) { next(err); }
});
