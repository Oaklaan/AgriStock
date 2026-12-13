import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, ClipboardList, Package, ShoppingCart } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { useDashboardStats, useLowStockProducts } from '../hooks/useAnalytics';
import { useAuthStore } from '../store/authStore';
import { ordersApi, transactionsApi } from '../services/api';
import type { Order, Product, Transaction } from '../types';
import { DashboardPage } from './DashboardPage';

const formatCurrency = (value?: number) => value == null
  ? '—'
  : new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(value));

function StatCard({
  label,
  value,
  accent,
  icon: Icon,
}: {
  label: string;
  value: number | string | undefined;
  accent: string;
  icon: typeof Package;
}) {
  return (
    <div className="stat-card" style={{ background: `${accent}18` }}>
      <div style={{
        width: 34, height: 34, borderRadius: 9, marginBottom: 14,
        background: `${accent}24`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={16} style={{ color: accent }} />
      </div>
      <span style={{
        fontFamily: "'Playfair Display', serif", fontSize: 27, fontWeight: 700,
        color: 'var(--cream)', display: 'block', lineHeight: 1,
      }}>{value ?? '—'}</span>
      <p style={{ fontSize: 11, color: 'var(--sand)', marginTop: 7, opacity: 0.8 }}>{label}</p>
    </div>
  );
}

function DashboardHeader({ title, description }: { title: string; description: string }) {
  const name = useAuthStore((state) => state.user?.name);
  const warehouseId = useAuthStore((state) => state.user?.warehouseId);

  return (
    <div style={{
      borderRadius: 18, padding: '24px 28px', minHeight: 124,
      background: 'linear-gradient(115deg, rgba(58,122,48,0.28), rgba(32,112,168,0.12))',
      border: '1px solid rgba(255,255,255,0.08)',
    }} className="fade-up">
      <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--lime)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 6 }}>
        {name ? `Welcome, ${name}` : 'AgriInventory'}
      </p>
      <h1 className="page-title" style={{ fontSize: 24 }}>{title}</h1>
      <p style={{ fontSize: 13, color: 'var(--sand)', marginTop: 5, opacity: 0.8 }}>
        {description}{warehouseId ? ' · Assigned warehouse' : ''}
      </p>
    </div>
  );
}

function QuickLink({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Package }) {
  return (
    <Link
      to={to}
      className="card-solid"
      style={{
        padding: 16, minHeight: 76, display: 'flex', alignItems: 'center', gap: 12,
        textDecoration: 'none', color: 'var(--cream)',
      }}
    >
      <Icon size={18} style={{ color: 'var(--lime)' }} />
      <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
    </Link>
  );
}

function ReorderList({ products }: { products: Product[] }) {
  return (
    <section className="card-solid" style={{ overflow: 'hidden' }}>
      <div style={{
        padding: '15px 18px', display: 'flex', alignItems: 'center', gap: 9,
        borderBottom: '1px solid rgba(255,255,255,0.07)',
      }}>
        <AlertTriangle size={15} style={{ color: 'var(--amber-warm)' }} />
        <h2 style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--wheat)' }}>Stock needing attention</h2>
        <Link to="/inventory" style={{ fontSize: 11, color: 'var(--lime)', textDecoration: 'none' }}>Open inventory</Link>
      </div>
      {products.length ? (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead><tr>{['Product', 'SKU', 'On hand', 'Reorder at'].map((label) => <th key={label}>{label}</th>)}</tr></thead>
            <tbody>
              {products.slice(0, 6).map((product) => (
                <tr key={product.id}>
                  <td style={{ color: 'var(--cream)', fontWeight: 500 }}>{product.name}</td>
                  <td style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--sand)' }}>{product.sku}</td>
                  <td style={{ color: Number(product.qtyOnHand) <= 0 ? '#e88878' : 'var(--amber-warm)', fontWeight: 700 }}>
                    {String(product.qtyOnHand)} {product.unitOfMeasure}
                  </td>
                  <td style={{ color: 'var(--sand)' }}>{String(product.reorderPoint)} {product.unitOfMeasure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p style={{ padding: 22, fontSize: 12, color: 'var(--sand)', opacity: 0.7 }}>No products currently need reordering.</p>
      )}
    </section>
  );
}

function ManagerDashboard() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: lowStock = [] } = useLowStockProducts();
  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['orders', 'manager-dashboard'],
    queryFn: () => ordersApi.list({ limit: 5 }),
  });
  const recentOrders = (orders as Order[]).slice(0, 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <DashboardHeader title="Manager dashboard" description="Warehouse performance and operational priorities" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 13 }}>
        <StatCard label="Products in warehouse" value={statsLoading ? '—' : stats?.totalProducts} accent="#5aaa4d" icon={Package} />
        <StatCard label="Stock alerts" value={statsLoading ? '—' : stats?.lowStockCount} accent="#e09828" icon={AlertTriangle} />
        <StatCard label="Open orders" value={statsLoading ? '—' : stats?.totalOrders} accent="#74b8e8" icon={ShoppingCart} />
        <StatCard label="Inventory value" value={statsLoading ? '—' : formatCurrency(stats?.inventoryValue)} accent="#8bbf68" icon={ClipboardList} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <QuickLink to="/inventory" label="Manage products and stock" icon={Package} />
        <QuickLink to="/orders" label="Review and create orders" icon={ShoppingCart} />
        <QuickLink to="/transactions" label="Inspect stock movement" icon={ClipboardList} />
      </div>
      <ReorderList products={lowStock as Product[]} />
      <section className="card-solid" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '15px 18px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center' }}>
          <h2 style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--wheat)' }}>Recent orders</h2>
          <Link to="/orders" style={{ fontSize: 11, color: 'var(--lime)', textDecoration: 'none' }}>View orders</Link>
        </div>
        {ordersLoading ? (
          <p style={{ padding: 20, fontSize: 12, color: 'var(--sand)' }}>Loading orders…</p>
        ) : recentOrders.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead><tr>{['Order', 'Type', 'Status', 'Amount', 'Created'].map((label) => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td style={{ color: 'var(--wheat)', fontFamily: "'DM Mono', monospace", fontSize: 11 }}>{order.orderNumber}</td>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{order.type}</td>
                    <td><span className="badge-blue">{order.status}</span></td>
                    <td style={{ color: 'var(--cream)' }}>{formatCurrency(order.totalAmount)}</td>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{format(new Date(order.createdAt), 'dd MMM yy')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ padding: 22, fontSize: 12, color: 'var(--sand)', opacity: 0.7 }}>No orders for this warehouse yet.</p>
        )}
      </section>
    </div>
  );
}

function WarehouseDashboard() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: lowStock = [] } = useLowStockProducts();
  const { data: transactionResponse, isLoading: transactionsLoading } = useQuery({
    queryKey: ['transactions', 'warehouse-dashboard'],
    queryFn: () => transactionsApi.list({ page: 1, limit: 6 }),
  });
  const transactions: Transaction[] = transactionResponse?.data ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <DashboardHeader title="Warehouse dashboard" description="Daily stock, receiving, and dispatch activity" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 13 }}>
        <StatCard label="Assigned products" value={statsLoading ? '—' : stats?.totalProducts} accent="#5aaa4d" icon={Package} />
        <StatCard label="Low stock" value={statsLoading ? '—' : stats?.lowStockCount} accent="#e09828" icon={AlertTriangle} />
        <StatCard label="Out of stock" value={statsLoading ? '—' : stats?.outOfStockCount} accent="#e88878" icon={ArrowUpRight} />
        <StatCard label="Open orders" value={statsLoading ? '—' : stats?.totalOrders} accent="#74b8e8" icon={ShoppingCart} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <QuickLink to="/inventory" label="Receive or dispatch stock" icon={Package} />
        <QuickLink to="/transactions" label="View stock movement log" icon={ClipboardList} />
        <QuickLink to="/orders" label="View warehouse orders" icon={ShoppingCart} />
      </div>
      <ReorderList products={lowStock as Product[]} />
      <section className="card-solid" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '15px 18px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
          <h2 style={{ fontSize: 13, fontWeight: 600, color: 'var(--wheat)' }}>Recent stock activity</h2>
        </div>
        {transactionsLoading ? (
          <p style={{ padding: 20, fontSize: 12, color: 'var(--sand)' }}>Loading stock activity…</p>
        ) : transactions.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead><tr>{['Date', 'Product', 'Movement', 'Quantity', 'By'].map((label) => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{format(new Date(transaction.createdAt), 'dd MMM, HH:mm')}</td>
                    <td style={{ color: 'var(--cream)', fontWeight: 500 }}>{transaction.product?.name ?? 'Product'}</td>
                    <td>
                      <span className={transaction.type === 'INBOUND' || transaction.type === 'RETURN' ? 'badge-green' : 'badge-blue'} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {transaction.type === 'INBOUND' || transaction.type === 'RETURN' ? <ArrowDownLeft size={11} /> : <ArrowUpRight size={11} />}
                        {transaction.type}
                      </span>
                    </td>
                    <td style={{ color: 'var(--wheat)', fontWeight: 600 }}>{String(transaction.quantity)}</td>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{transaction.user?.name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ padding: 22, fontSize: 12, color: 'var(--sand)', opacity: 0.7 }}>No stock movements recorded yet.</p>
        )}
      </section>
    </div>
  );
}

export function RoleDashboardPage() {
  const role = useAuthStore((state) => state.user?.role);

  if (role === 'ADMIN') return <DashboardPage />;
  if (role === 'MANAGER') return <ManagerDashboard />;
  return <WarehouseDashboard />;
}
