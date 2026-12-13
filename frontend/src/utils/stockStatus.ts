export type StockStatus = 'out' | 'low' | 'in';

export function getStockStatus(quantity: number, reorderPoint: number): StockStatus {
  if (quantity <= 0) return 'out';
  if (quantity <= reorderPoint) return 'low';
  return 'in';
}
