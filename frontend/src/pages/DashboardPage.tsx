// src/pages/DashboardPage.tsx
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import { Package, AlertTriangle, XCircle, ShoppingCart, TrendingUp, IndianRupee, Leaf, Droplets } from 'lucide-react';
import { useDashboardStats, useStockByCategory, useTransactionsTrend, useLowStockProducts } from '../hooks/useAnalytics';

// Unsplash agricultural images
const HERO_IMG     = 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1600&q=75&auto=format&fit=crop';
const IRRIGATION   = 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&q=70&auto=format&fit=crop';
const FERTILIZER   = 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=600&q=70&auto=format&fit=crop';

const CHART_COLORS = ['#5aaa4d','#e09828','#2070a8','#b03020','#8b5cf6'];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'rgba(28,20,9,0.95)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
      <p style={{ color: 'var(--sand)', marginBottom: 6 }}>{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color, fontWeight: 600 }}>{p.name}: {p.value}</p>
      ))}
    </div>
  );
};

function AnimatedNumber({ value, prefix = '' }: { value: number | string; prefix?: string }) {
  return (
    <span className="count-up" style={{
      fontFamily: "'Playfair Display', serif",
      fontSize: 28, fontWeight: 700, color: 'var(--cream)',
      display: 'block', lineHeight: 1,
    }}>
      {prefix}{typeof value === 'number' ? value.toLocaleString('en-IN') : value}
    </span>
  );
}

export function DashboardPage() {
  const { data: stats, isLoading: sl } = useDashboardStats();
  const { data: byCategory }           = useStockByCategory();
  const { data: trend }                = useTransactionsTrend();
  const { data: lowStock }             = useLowStockProducts();

  const formatINR = (v: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Hero banner with farm image ─────────────── */}
      <div style={{
        borderRadius: 20, overflow: 'hidden', position: 'relative', height: 180,
        backgroundImage: `url(${HERO_IMG})`, backgroundSize: 'cover', backgroundPosition: 'center 40%',
      }} className="fade-up">
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg, rgba(10,8,4,0.88) 0%, rgba(10,8,4,0.45) 60%, rgba(10,8,4,0.15) 100%)' }} />
        <div style={{ position: 'relative', zIndex: 1, padding: '28px 32px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--lime)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>
              Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}
            </p>
            <h1 className="page-title" style={{ fontSize: 26 }}>Inventory Overview</h1>
            <p style={{ fontSize: 13, color: 'var(--sand)', marginTop: 4, opacity: 0.8 }}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--sand)' }}>
              <Leaf size={13} style={{ color: 'var(--lime)' }} />
              Agricultural Hardware
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--sand)' }}>
              <Droplets size={13} style={{ color: '#74b8e8' }} />
              Pune, Maharashtra
            </div>
          </div>
        </div>
      </div>

      {/* ── KPI stat cards ───────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14 }}>
        {[
          { label: 'Total products',   value: sl ? '—' : stats?.totalProducts,    icon: Package,       accent: '#5aaa4d', bg: 'rgba(58,122,48,0.15)',  delay: 'stagger-1' },
          { label: 'Low stock',        value: sl ? '—' : stats?.lowStockCount,    icon: AlertTriangle, accent: '#e09828', bg: 'rgba(184,120,32,0.15)', delay: 'stagger-2' },
          { label: 'Out of stock',     value: sl ? '—' : stats?.outOfStockCount,  icon: XCircle,       accent: '#e88878', bg: 'rgba(176,48,32,0.15)',  delay: 'stagger-3' },
          { label: 'Open orders',      value: sl ? '—' : stats?.totalOrders,      icon: ShoppingCart,  accent: '#74b8e8', bg: 'rgba(32,112,168,0.15)', delay: 'stagger-4' },
        ].map(({ label, value, icon: Icon, accent, bg, delay }) => (
          <div key={label} className={`stat-card fade-up ${delay}`} style={{ background: bg }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ width: 34, height: 34, borderRadius: 9, background: `rgba(${accent === '#5aaa4d' ? '90,170,77' : accent === '#e09828' ? '224,152,40' : accent === '#e88878' ? '232,136,120' : '116,184,232'},0.20)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={16} style={{ color: accent }} />
              </div>
              <TrendingUp size={12} style={{ color: accent, opacity: 0.5 }} />
            </div>
            <AnimatedNumber value={value ?? '—'} />
            <p style={{ fontSize: 11, color: 'var(--sand)', marginTop: 6, opacity: 0.75 }}>{label}</p>
          </div>
        ))}

        {/* Inventory value card — wider */}
        <div className="stat-card fade-up stagger-5" style={{ background: 'rgba(90,170,77,0.10)', gridColumn: 'span 1' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: 'rgba(90,170,77,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IndianRupee size={16} style={{ color: 'var(--lime)' }} />
            </div>
          </div>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 700, color: 'var(--lime)', display: 'block', lineHeight: 1 }}>
            {sl || !stats ? '—' : formatINR(stats.inventoryValue)}
          </span>
          <p style={{ fontSize: 11, color: 'var(--sand)', marginTop: 6, opacity: 0.75 }}>Inventory value</p>
        </div>
      </div>

      {/* ── Charts row ───────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>

        {/* Area chart — transactions trend */}
        <div className="card-solid fade-up stagger-2" style={{ padding: 20, gridColumn: 'span 2' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
            <TrendingUp size={15} style={{ color: 'var(--moss)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--wheat)' }}>Stock movement — last 30 days</span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={trend ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="gradIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#5aaa4d" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#5aaa4d" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gradOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#e88878" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#e88878" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--sand)', opacity: 0.6 }} tickFormatter={d => d.slice(5)} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--sand)', opacity: 0.6 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="inbound"  name="Inbound"  stroke="#5aaa4d" strokeWidth={2} fill="url(#gradIn)"  dot={false} />
              <Area type="monotone" dataKey="outbound" name="Outbound" stroke="#e88878" strokeWidth={2} fill="url(#gradOut)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie chart — by category */}
        <div className="card-solid fade-up stagger-3" style={{ padding: 20 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--wheat)', marginBottom: 16 }}>By category</p>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={byCategory ?? []} dataKey="totalQty" nameKey="category" cx="50%" cy="50%" outerRadius={68} innerRadius={32} paddingAngle={3}>
                {(byCategory ?? []).map((_: any, i: number) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={0} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 }}>
            {(byCategory ?? []).slice(0, 4).map((c: any, i: number) => (
              <div key={c.category} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <div style={{ width: 7, height: 7, borderRadius: 99, background: CHART_COLORS[i % CHART_COLORS.length], flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: 'var(--sand)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.category}</span>
                <span style={{ fontSize: 11, color: 'var(--wheat)', fontWeight: 600 }}>{c.totalQty}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Image cards row ──────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }} className="fade-up stagger-4">
        {[
          { img: IRRIGATION, label: 'Irrigation systems', count: (byCategory ?? []).find((c: any) => c.category === 'Irrigation')?.productCount ?? 0, color: '#74b8e8' },
          { img: FERTILIZER, label: 'Fertilizers & chemicals', count: (byCategory ?? []).find((c: any) => c.category?.includes('Fertilizer'))?.productCount ?? 0, color: '#5aaa4d' },
        ].map(({ img, label, count, color }) => (
          <div key={label} style={{ borderRadius: 16, overflow: 'hidden', position: 'relative', height: 110 }}>
            <img src={img} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(10,8,4,0.82) 0%, rgba(10,8,4,0.30) 100%)' }} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 18px', gap: 14 }}>
              <div>
                <p style={{ fontSize: 12, fontWeight: 600, color, marginBottom: 3 }}>{label}</p>
                <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 700, color: 'var(--cream)', lineHeight: 1 }}>
                  {count} <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--sand)' }}>products</span>
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Low stock alert table ────────────────────── */}
      {lowStock && lowStock.length > 0 && (
        <div className="card-solid fade-up stagger-5">
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(184,120,32,0.20)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={14} style={{ color: 'var(--amber-warm)' }} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--wheat)', flex: 1 }}>Products needing reorder</span>
            <span className="badge-amber">{lowStock.length} items</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  {['Product', 'SKU', 'Category', 'Qty on hand', 'Reorder at', 'Status'].map(h => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lowStock.map((p: any) => (
                  <tr key={p.id}>
                    <td style={{ color: 'var(--cream)', fontWeight: 500 }}>{p.name}</td>
                    <td><span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--sand)' }}>{p.sku}</span></td>
                    <td style={{ color: 'var(--sand)', fontSize: 12 }}>{p.category?.name}</td>
                    <td style={{ fontWeight: 700, color: Number(p.qtyOnHand) <= 0 ? '#e88878' : 'var(--amber-warm)' }}>{String(p.qtyOnHand)}</td>
                    <td style={{ color: 'var(--sand)' }}>{String(p.reorderPoint)}</td>
                    <td>{Number(p.qtyOnHand) <= 0 ? <span className="badge-red">Out of stock</span> : <span className="badge-amber">Low stock</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
