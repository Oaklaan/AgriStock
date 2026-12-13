// src/App.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useStockAlerts } from './hooks/useStockAlerts';
import { useAuthStore } from './store/authStore';
import type { UserRole } from './types';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/LoginPage';
import { RoleDashboardPage } from './pages/RoleDashboardPage';
import { UserAccessPage } from './pages/UserAccessPage';
import { InventoryPage } from './pages/InventoryPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { OrdersPage } from './pages/OrdersPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppInner() {
  useStockAlerts(); // WebSocket alerts — runs globally for entire session
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"    element={<RoleDashboardPage />} />
        <Route path="inventory"    element={<InventoryPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="orders"       element={<OrdersPage />} />
        <Route path="users"        element={<RequireRole roles={['ADMIN']}><UserAccessPage /></RequireRole>} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated());
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRole({ children, roles }: { children: React.ReactNode; roles: UserRole[] }) {
  const role = useAuthStore((state) => state.user?.role);
  if (!role || !roles.includes(role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppInner />
        <Toaster
          position="top-right"
          richColors
          expand
          toastOptions={{ duration: 5000 }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
