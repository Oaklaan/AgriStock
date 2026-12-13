// src/socket/alertService.ts
import { Server } from 'socket.io';
import { logger } from '../middleware/logger';

export async function checkAndEmitAlerts(io: Server, product: any) {
  const { id, name, qtyOnHand, reorderPoint, warehouseId } = product;
  const qty = Number(qtyOnHand);
  const threshold = Number(reorderPoint);

  let alertType: 'OUT_OF_STOCK' | 'LOW_STOCK' | null = null;
  if (qty <= 0)          alertType = 'OUT_OF_STOCK';
  else if (qty <= threshold) alertType = 'LOW_STOCK';

  if (!alertType) return;

  const payload = {
    productId: id,
    name,
    qtyOnHand: qty,
    reorderPoint: threshold,
    alertType,
    timestamp: new Date().toISOString(),
  };

  // Managers and warehouse staff receive alerts through their assigned warehouse room.
  io.to('ADMIN')
    .to(`warehouse:${warehouseId}`)
    .emit('stock:alert', payload);

  logger.info(`Alert emitted — ${alertType}: ${name} (${qty} remaining)`);
}
