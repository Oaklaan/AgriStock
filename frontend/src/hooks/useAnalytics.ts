// src/hooks/useAnalytics.ts
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../services/api';

export function useDashboardStats() {
  return useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: analyticsApi.dashboard,
    refetchInterval: 60_000, // refresh every minute
  });
}

export function useStockByCategory() {
  return useQuery({
    queryKey: ['analytics', 'stock-by-category'],
    queryFn: analyticsApi.stockByCategory,
    staleTime: 120_000,
  });
}

export function useTransactionsTrend() {
  return useQuery({
    queryKey: ['analytics', 'trend'],
    queryFn: analyticsApi.transactionsTrend,
    staleTime: 120_000,
  });
}

export function useLowStockProducts() {
  return useQuery({
    queryKey: ['analytics', 'low-stock'],
    queryFn: analyticsApi.lowStock,
    refetchInterval: 30_000,
  });
}
