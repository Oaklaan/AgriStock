import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import { mkdtemp, rm } from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mockedDb = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  product: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), update: vi.fn(), create: vi.fn() },
  transaction: { create: vi.fn() },
  order: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('../db', () => ({ prisma: mockedDb }));
vi.mock('../socket/socket', () => ({ getIO: () => ({}) }));
vi.mock('../socket/alertService', () => ({ checkAndEmitAlerts: vi.fn() }));

import { productsRouter } from '../routes/products';
import { ordersRouter } from '../routes/orders';
import { errorHandler } from '../middleware/errorHandler';

const app = express();
app.use(express.json());
app.use('/api/v1/products', productsRouter);
app.use('/api/v1/orders', ordersRouter);
app.get('/explode', (_req, _res, next) => next(new Error('database password leaked')));
app.use(errorHandler);

const server = http.createServer(app);
let baseUrl = '';
let currentUser: {
  id: string;
  email: string;
  role: string;
  warehouseId: string | null;
  isActive: boolean;
};
let stockProduct: { id: string; name: string; warehouseId: string; qtyOnHand: number; reorderPoint: number };
let txProductUpdate: any;
let txProductCreate: any;
let txTransactionCreate: any;
let txOrderFindUnique: any;
let txOrderUpdate: any;
let paymentProofDirectory = '';
let previousPaymentProofDirectory: string | undefined;

function token(overrides: Record<string, unknown> = {}) {
  return jwt.sign({ id: currentUser.id, ...overrides }, process.env.JWT_SECRET!);
}

async function request(path: string, init: RequestInit = {}, userToken = token()) {
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${userToken}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
  });
}

beforeAll(async () => {
  process.env.JWT_SECRET = 'vitest-only-secret-that-is-long-enough';
  previousPaymentProofDirectory = process.env.PAYMENT_PROOF_DIR;
  paymentProofDirectory = await mkdtemp(path.join(os.tmpdir(), 'agri-payment-proof-'));
  process.env.PAYMENT_PROOF_DIR = paymentProofDirectory;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await rm(paymentProofDirectory, { recursive: true, force: true });
  if (previousPaymentProofDirectory === undefined) delete process.env.PAYMENT_PROOF_DIR;
  else process.env.PAYMENT_PROOF_DIR = previousPaymentProofDirectory;
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NODE_ENV = 'test';
  currentUser = {
    id: 'manager-1',
    email: 'manager@example.test',
    role: 'MANAGER',
    warehouseId: 'warehouse-a',
    isActive: true,
  };
  mockedDb.user.findUnique.mockImplementation(async () => currentUser);
  mockedDb.product.findMany.mockResolvedValue([]);
  mockedDb.product.count.mockResolvedValue(0);
  stockProduct = {
    id: 'product-1',
    name: 'Seed packet',
    warehouseId: 'warehouse-a',
    qtyOnHand: 10,
    reorderPoint: 3,
  };
  txProductUpdate = vi.fn(async ({ data }: { data: { qtyOnHand: number } }) => ({ ...stockProduct, ...data }));
  txProductCreate = vi.fn(async ({ data }: { data: unknown }) => ({ id: 'new-product', ...data as object }));
  txTransactionCreate = vi.fn(async ({ data }: { data: unknown }) => data);
  txOrderFindUnique = vi.fn(async () => null);
  txOrderUpdate = vi.fn(async ({ data }: { data: unknown }) => data);
  const tx = {
    product: {
      findFirst: vi.fn(async ({ where }: { where: { id: string; warehouseId?: string } }) =>
        where.id === stockProduct.id && (!where.warehouseId || where.warehouseId === stockProduct.warehouseId)
          ? stockProduct
          : null),
      update: txProductUpdate,
      create: txProductCreate,
    },
    transaction: { create: txTransactionCreate },
    order: {
      findUnique: txOrderFindUnique,
      update: txOrderUpdate,
    },
  };
  mockedDb.$transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx));
});

describe('stock movements', () => {
  it('creates an opening stock ledger entry with a newly stocked product', async () => {
    const response = await request('/api/v1/products', {
      method: 'POST',
      body: JSON.stringify({
        sku: 'SEED-001',
        name: 'Seed packet',
        categoryId: '00000000-0000-4000-8000-000000000001',
        supplierId: 'supplier-1',
        warehouseId: 'warehouse-other',
        unitOfMeasure: 'pcs',
        qtyOnHand: 8,
        unitCost: 2.5,
      }),
    });

    expect(response.status).toBe(201);
    expect(txProductCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ qtyOnHand: 8, warehouseId: 'warehouse-a' }),
    }));
    expect(txTransactionCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: 'INBOUND',
        quantity: 8,
        qtyBefore: 0,
        qtyAfter: 8,
        performedBy: 'manager-1',
        notes: 'Opening stock',
      }),
    }));
  });

  it('adds inbound stock and records matching before and after balances atomically', async () => {
    const response = await request('/api/v1/products/product-1/stock', {
      method: 'PUT',
      body: JSON.stringify({ type: 'INBOUND', quantity: 5 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ qtyOnHand: 15 });
    expect(txProductUpdate).toHaveBeenCalledWith({ where: { id: 'product-1' }, data: { qtyOnHand: 15 } });
    expect(txTransactionCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: 'INBOUND', quantity: 5, qtyBefore: 10, qtyAfter: 15 }),
    }));
    expect(mockedDb.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });

  it('subtracts outbound stock without allowing a negative balance', async () => {
    const response = await request('/api/v1/products/product-1/stock', {
      method: 'PUT',
      body: JSON.stringify({ type: 'OUTBOUND', quantity: 4 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ qtyOnHand: 6 });
    expect(txTransactionCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: 'OUTBOUND', quantity: 4, qtyBefore: 10, qtyAfter: 6 }),
    }));

    txProductUpdate.mockClear();
    txTransactionCreate.mockClear();
    const overdraw = await request('/api/v1/products/product-1/stock', {
      method: 'PUT',
      body: JSON.stringify({ type: 'OUTBOUND', quantity: 11 }),
    });
    expect(overdraw.status).toBe(409);
    expect(txProductUpdate).not.toHaveBeenCalled();
    expect(txTransactionCreate).not.toHaveBeenCalled();
  });

  it('treats an adjustment as the newly counted balance and records the difference', async () => {
    const response = await request('/api/v1/products/product-1/stock', {
      method: 'PUT',
      body: JSON.stringify({ type: 'ADJUSTMENT', quantity: 3 }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ qtyOnHand: 3 });
    expect(txTransactionCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: 'ADJUSTMENT', quantity: 7, qtyBefore: 10, qtyAfter: 3 }),
    }));
  });

  it('asks the client to refresh when a concurrent stock update wins', async () => {
    mockedDb.$transaction.mockRejectedValueOnce({ code: 'P2034' });
    const response = await request('/api/v1/products/product-1/stock', {
      method: 'PUT',
      body: JSON.stringify({ type: 'OUTBOUND', quantity: 1 }),
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'Stock changed during this update. Refresh and try again.' });
  });
});

describe('order completion', () => {
  it('adds purchase quantities to inventory and records linked inbound transactions', async () => {
    txOrderFindUnique.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-1',
      type: 'PURCHASE',
      status: 'PROCESSING',
      items: [{
        productId: 'product-1',
        quantity: 5,
        unitPrice: 3,
        product: { ...stockProduct },
      }],
    });

    const response = await request('/api/v1/orders/order-1/complete', { method: 'POST' });

    expect(response.status).toBe(200);
    expect(txProductUpdate).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'product-1' },
      data: { qtyOnHand: expect.anything() },
    }));
    expect(Number(txProductUpdate.mock.calls[0][0].data.qtyOnHand)).toBe(15);
    expect(txTransactionCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: 'INBOUND',
        quantity: expect.anything(),
        qtyBefore: expect.anything(),
        qtyAfter: expect.anything(),
        orderId: 'order-1',
        performedBy: 'manager-1',
      }),
    }));
    expect(txOrderUpdate).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'order-1' },
      data: expect.objectContaining({ status: 'COMPLETED', completedAt: expect.any(Date) }),
    }));
  });

  it('subtracts sales quantities from inventory and records linked outbound transactions', async () => {
    txOrderFindUnique.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-1',
      type: 'SALES',
      status: 'PROCESSING',
      items: [{
        productId: 'product-1',
        quantity: 4,
        unitPrice: 3,
        product: { ...stockProduct },
      }],
    });

    const response = await request('/api/v1/orders/order-1/complete', { method: 'POST' });

    expect(response.status).toBe(200);
    expect(Number(txProductUpdate.mock.calls[0][0].data.qtyOnHand)).toBe(6);
    expect(txTransactionCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: 'OUTBOUND', orderId: 'order-1', performedBy: 'manager-1' }),
    }));
  });

  it('rejects a sales order that would create negative stock without completing it', async () => {
    txOrderFindUnique.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-1',
      type: 'SALES',
      status: 'PROCESSING',
      items: [{
        productId: 'product-1',
        quantity: 11,
        unitPrice: 3,
        product: { ...stockProduct },
      }],
    });

    const response = await request('/api/v1/orders/order-1/complete', { method: 'POST' });

    expect(response.status).toBe(409);
    expect(txProductUpdate).not.toHaveBeenCalled();
    expect(txTransactionCreate).not.toHaveBeenCalled();
    expect(txOrderUpdate).not.toHaveBeenCalled();
  });

  it('does not apply inventory movements a second time to a completed order', async () => {
    txOrderFindUnique.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-1',
      type: 'PURCHASE',
      status: 'COMPLETED',
      items: [],
    });

    const response = await request('/api/v1/orders/order-1/complete', { method: 'POST' });

    expect(response.status).toBe(409);
    expect(txProductUpdate).not.toHaveBeenCalled();
    expect(txTransactionCreate).not.toHaveBeenCalled();
    expect(txOrderUpdate).not.toHaveBeenCalled();
  });

  it('prevents managers from completing orders containing another warehouse products', async () => {
    txOrderFindUnique.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'ORD-1',
      type: 'PURCHASE',
      status: 'PROCESSING',
      items: [{
        productId: 'product-other',
        quantity: 5,
        unitPrice: 3,
        product: { ...stockProduct, id: 'product-other', warehouseId: 'warehouse-b' },
      }],
    });

    const response = await request('/api/v1/orders/order-1/complete', { method: 'POST' });

    expect(response.status).toBe(403);
    expect(txProductUpdate).not.toHaveBeenCalled();
    expect(txTransactionCreate).not.toHaveBeenCalled();
    expect(txOrderUpdate).not.toHaveBeenCalled();
  });
});

describe('permissions and warehouse boundaries', () => {
  it('rejects an inactive account before accessing protected data', async () => {
    currentUser.isActive = false;
    const response = await request('/api/v1/products');

    expect(response.status).toBe(401);
    expect(mockedDb.product.findMany).not.toHaveBeenCalled();
  });

  it('uses current database role and warehouse instead of stale token claims', async () => {
    const staleAdminToken = token({ role: 'ADMIN', warehouseId: 'warehouse-b' });
    const response = await request('/api/v1/products?warehouseId=warehouse-b', {}, staleAdminToken);

    expect(response.status).toBe(200);
    expect(mockedDb.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ warehouseId: 'warehouse-a' }),
    }));

    const adminAction = await request('/api/v1/products/product-1', {
      method: 'DELETE',
    }, staleAdminToken);
    expect(adminAction.status).toBe(403);
    expect(mockedDb.product.update).not.toHaveBeenCalled();
  });

  it('blocks manager orders containing products from another warehouse', async () => {
    const productId = '00000000-0000-4000-8000-000000000001';
    mockedDb.product.findMany.mockResolvedValue([]);
    const response = await request('/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify({ type: 'SALES', items: [{ productId, quantity: 1, unitPrice: 10 }] }),
    });

    expect(response.status).toBe(403);
    expect(mockedDb.order.create).not.toHaveBeenCalled();
  });
});

describe('order validation and API errors', () => {
  it('requires and stores a valid payment photo for purchase orders', async () => {
    const productId = '00000000-0000-4000-8000-000000000001';
    const withoutPhoto = await request('/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify({
        type: 'PURCHASE',
        supplierId: 'supplier-1',
        items: [{ productId, quantity: 1, unitPrice: 10 }],
      }),
    });

    expect(withoutPhoto.status).toBe(400);
    expect(await withoutPhoto.json()).toEqual({ error: 'A payment photo is required for purchase orders' });
    expect(mockedDb.order.create).not.toHaveBeenCalled();

    mockedDb.product.findMany.mockResolvedValue([{ id: productId }]);
    mockedDb.order.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'order-1',
      ...data,
      items: [],
    }));

    const formData = new FormData();
    formData.set('type', 'PURCHASE');
    formData.set('supplierId', 'supplier-1');
    formData.set('items', JSON.stringify([{ productId, quantity: 1, unitPrice: 10 }]));
    formData.set(
      'paymentPhoto',
      new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: 'image/png' }),
      'receipt.png'
    );

    const withPhoto = await request('/api/v1/orders', { method: 'POST', body: formData });

    expect(withPhoto.status).toBe(201);
    expect(await withPhoto.json()).toMatchObject({ hasPaymentProof: true });
    expect(mockedDb.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ paymentProofKey: expect.stringMatching(/^[0-9a-f-]+\.png$/) }),
    }));

    const storedKey = (mockedDb.order.create.mock.calls[0][0] as {
      data: { paymentProofKey: string };
    }).data.paymentProofKey;
    mockedDb.order.findUnique.mockResolvedValue({
      paymentProofKey: storedKey,
      items: [{ product: { warehouseId: 'warehouse-a' } }],
    });
    const proofResponse = await request('/api/v1/orders/order-1/payment-proof');
    expect(proofResponse.status).toBe(200);
    expect(proofResponse.headers.get('content-type')).toContain('image/png');
    expect(Array.from(new Uint8Array(await proofResponse.arrayBuffer()))).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    mockedDb.order.findUnique.mockResolvedValue({
      paymentProofKey: storedKey,
      items: [{ product: { warehouseId: 'warehouse-b' } }],
    });
    const outsideWarehouse = await request('/api/v1/orders/order-1/payment-proof');
    expect(outsideWarehouse.status).toBe(403);
  });

  it('rejects purchase orders without a supplier', async () => {
    const response = await request('/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify({
        type: 'PURCHASE',
        items: [{ productId: '00000000-0000-4000-8000-000000000001', quantity: 1, unitPrice: 10 }],
      }),
    });

    expect(response.status).toBe(400);
    expect(mockedDb.order.create).not.toHaveBeenCalled();
  });

  it('returns a generic message for unexpected production errors', async () => {
    process.env.NODE_ENV = 'production';
    const response = await request('/explode');

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Internal server error' });
  });
});
