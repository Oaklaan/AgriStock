// src/hooks/useStockAlerts.ts
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuthStore } from '../store/authStore';
import type { StockAlert } from '../types';

export function useStockAlerts() {
  const socketRef = useRef<Socket | null>(null);
  const token = useAuthStore(s => s.token);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!token) return;

    const socketOrigin = import.meta.env.DEV
      ? window.location.origin
      : import.meta.env.VITE_API_URL || window.location.origin;
    const socket = io(socketOrigin, {
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      reconnectionAttempts: Infinity,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      // On reconnect, re-fetch low-stock snapshot to catch any missed alerts
      queryClient.invalidateQueries({ queryKey: ['analytics', 'low-stock'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    });

    socket.on('stock:alert', (alert: StockAlert) => {
      // Invalidate product cache so the table updates live
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });

      const isOut = alert.alertType === 'OUT_OF_STOCK';

      if (isOut) {
        toast.error(`Out of stock: ${alert.name}`, {
          description: 'Stock has reached zero. Reorder immediately.',
          duration: 8000,
        });
      } else {
        toast.warning(`Low stock: ${alert.name}`, {
          description: `Only ${alert.qtyOnHand} ${''} units left (reorder at ${alert.reorderPoint})`,
          duration: 6000,
        });
      }
    });

    socket.on('connect_error', (err) => {
      console.warn('WebSocket connection error:', err.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, queryClient]);
}
