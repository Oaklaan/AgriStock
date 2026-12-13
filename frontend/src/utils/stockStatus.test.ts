import { describe, expect, it } from 'vitest';
import { getStockStatus } from './stockStatus';

describe('getStockStatus', () => {
  it('marks zero and negative stock as out of stock', () => {
    expect(getStockStatus(0, 5)).toBe('out');
    expect(getStockStatus(-1, 5)).toBe('out');
  });

  it('marks stock at or below the reorder point as low', () => {
    expect(getStockStatus(5, 5)).toBe('low');
    expect(getStockStatus(4, 5)).toBe('low');
  });

  it('marks stock above the reorder point as in stock', () => {
    expect(getStockStatus(6, 5)).toBe('in');
  });
});
