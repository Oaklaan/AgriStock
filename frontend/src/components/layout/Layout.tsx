// src/components/layout/Layout.tsx
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, ArrowLeftRight,
  ShoppingCart, LogOut, Sprout, Bell, ChevronRight, Users
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useLowStockProducts } from '../../hooks/useAnalytics';

const navItems = [
  { to: '/dashboard',    label: 'Dashboard',    icon: LayoutDashboard, img: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=400&q=60&auto=format&fit=crop' },
  { to: '/inventory',    label: 'Inventory',    icon: Package,          img: 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=400&q=60&auto=format&fit=crop' },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight,   img: '' },
  { to: '/orders',       label: 'Orders',       icon: ShoppingCart,     img: '' },
  { to: '/users',        label: 'User access',   icon: Users,            img: '' },
];

// Small decorative farm image for sidebar footer
const SIDEBAR_IMG = 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400&q=70&auto=format&fit=crop';

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { data: lowStock } = useLowStockProducts();
  const alertCount = lowStock?.length ?? 0;
  const visibleNavItems = navItems.filter((item) => item.to !== '/users' || user?.role === 'ADMIN');

  const handleLogout = () => { logout(); navigate('/login'); };

  const initials = user?.name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2) ?? 'U';

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--soil)' }}>

      {/* ── Sidebar ─────────────────────────────────── */}
      <aside style={{
        width: 240, flexShrink: 0, display: 'flex', flexDirection: 'column',
        background: 'var(--bark)',
        borderRight: '1px solid rgba(255,255,255,0.07)',
      }}>

        {/* Logo */}
        <div style={{ padding: '20px 20px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, rgba(90,170,77,0.25), rgba(58,122,48,0.15))',
              border: '1px solid rgba(90,170,77,0.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Sprout size={18} style={{ color: 'var(--lime)' }} />
            </div>
            <div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 15, fontWeight: 700, color: 'var(--cream)', lineHeight: 1.2 }}>AgriInventory</div>
              <div style={{ fontSize: 10, color: 'var(--sand)', opacity: 0.6, letterSpacing: '0.04em' }}>Hardware Management</div>
            </div>
          </div>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--sand)', opacity: 0.45, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '4px 10px 8px' }}>
            Navigation
          </div>
          {visibleNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 12px', borderRadius: 10,
                fontSize: 13, fontWeight: isActive ? 600 : 400,
                textDecoration: 'none',
                color: isActive ? 'var(--cream)' : 'var(--sand)',
                background: isActive ? 'rgba(90,170,77,0.14)' : 'transparent',
                border: `1px solid ${isActive ? 'rgba(90,170,77,0.25)' : 'transparent'}`,
                transition: 'all 0.15s',
                position: 'relative',
              })}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement;
                if (!el.getAttribute('aria-current')) {
                  el.style.background = 'rgba(255,255,255,0.05)';
                  el.style.color = 'var(--cream)';
                }
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement;
                if (!el.getAttribute('aria-current')) {
                  el.style.background = 'transparent';
                  el.style.color = 'var(--sand)';
                }
              }}
            >
              <Icon size={16} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{label}</span>
              {to === '/inventory' && alertCount > 0 && (
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 99,
                  background: 'rgba(184,120,32,0.30)', color: 'var(--amber-warm)',
                  border: '1px solid rgba(184,120,32,0.40)',
                }}>
                  {alertCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Sidebar farm image card */}
        <div style={{ padding: '0 10px 10px' }}>
          <div style={{
            borderRadius: 14, overflow: 'hidden', position: 'relative', height: 100,
            backgroundImage: `url(${SIDEBAR_IMG})`,
            backgroundSize: 'cover', backgroundPosition: 'center',
          }}>
            <div style={{
              position: 'absolute', inset: 0,
              background: 'linear-gradient(to top, rgba(10,8,4,0.85) 0%, rgba(10,8,4,0.20) 100%)',
            }} />
            <div style={{ position: 'absolute', bottom: 10, left: 12, right: 12 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--cream)', marginBottom: 1 }}>Season health</p>
              <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.15)' }}>
                <div style={{ height: '100%', width: '72%', borderRadius: 99, background: 'linear-gradient(90deg, var(--sprout), var(--lime))' }} />
              </div>
            </div>
          </div>
        </div>

        {/* User footer */}
        <div style={{ padding: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '8px 10px', borderRadius: 12,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.07)',
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: 99, flexShrink: 0,
              background: 'linear-gradient(135deg, var(--sprout), var(--leaf))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, fontWeight: 700, color: '#fff',
            }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--cream)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name}</p>
              <p style={{ fontSize: 10, color: 'var(--sand)', opacity: 0.7 }}>{user?.role}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--sand)', opacity: 0.6, padding: 4, borderRadius: 6, transition: 'opacity 0.15s' }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '0.6')}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main content ─────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>

        {/* Topbar */}
        <header style={{
          height: 60, flexShrink: 0, display: 'flex', alignItems: 'center',
          padding: '0 24px', gap: 12,
          background: 'rgba(28,20,9,0.85)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          backdropFilter: 'blur(12px)',
        }}>
          {/* Current page breadcrumb */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--sand)', opacity: 0.5 }}>AgriInventory</span>
            <ChevronRight size={12} style={{ color: 'var(--sand)', opacity: 0.35 }} />
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--wheat)' }}>
              {navItems.find(n => location.pathname.startsWith(n.to))?.label ?? 'Dashboard'}
            </span>
          </div>

          {/* Alert badge */}
          {alertCount > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 99,
              background: 'rgba(184,120,32,0.18)',
              border: '1px solid rgba(184,120,32,0.35)',
              fontSize: 12, fontWeight: 600, color: 'var(--amber-warm)',
              cursor: 'default',
            }}>
              <Bell size={13} />
              {alertCount} low stock {alertCount === 1 ? 'alert' : 'alerts'}
            </div>
          )}

          {/* Date */}
          <div style={{ fontSize: 12, color: 'var(--sand)', opacity: 0.5 }}>
            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        </header>

        {/* Scrollable page area */}
        <main style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
