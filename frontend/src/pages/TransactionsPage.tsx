// src/pages/TransactionsPage.tsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { transactionsApi } from '../services/api';
import { format } from 'date-fns';
import { ArrowDownLeft, ArrowUpRight, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import type { Transaction, TransactionType } from '../types';

const HEADER_IMG = 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1400&q=70&auto=format&fit=crop';

const TYPE_CONFIG: Record<TransactionType, { badge: string; icon: any; label: string }> = {
  INBOUND:    { badge: 'badge-green', icon: ArrowDownLeft, label: 'Inbound'    },
  OUTBOUND:   { badge: 'badge-red',   icon: ArrowUpRight,  label: 'Outbound'   },
  ADJUSTMENT: { badge: 'badge-blue',  icon: RefreshCw,     label: 'Adjustment' },
  RETURN:     { badge: 'badge-blue',  icon: RotateCcw,     label: 'Return'     },
  DAMAGED:    { badge: 'badge-gray',  icon: Trash2,        label: 'Damaged'    },
};

export function TransactionsPage() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', page, type],
    queryFn:  () => transactionsApi.list({ page, limit: 30, ...(type && { type }) }),
  });

  const transactions: Transaction[] = data?.data ?? [];
  const total: number               = data?.total ?? 0;
  const totalPages                  = Math.ceil(total / 30);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* Header banner */}
      <div style={{
        borderRadius: 18, overflow: 'hidden', position: 'relative', height: 110,
        backgroundImage: `url(${HEADER_IMG})`, backgroundSize: 'cover', backgroundPosition: 'center',
      }} className="fade-up">
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg, rgba(10,8,4,0.90) 0%, rgba(10,8,4,0.50) 100%)' }} />
        <div style={{ position: 'relative', zIndex: 1, padding: '22px 24px' }}>
          <h1 className="page-title" style={{ fontSize: 22 }}>Transactions</h1>
          <p style={{ fontSize: 13, color: 'var(--sand)', marginTop: 3, opacity: 0.8 }}>Full stock movement ledger — {total} records</p>
        </div>
      </div>

      {/* Filter */}
      <div className="fade-up stagger-1" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={type} onChange={e => { setType(e.target.value); setPage(1); }} className="input" style={{ maxWidth: 200 }}>
          <option value="">All transaction types</option>
          {Object.entries(TYPE_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <span style={{ fontSize: 12, color: 'var(--sand)', opacity: 0.6 }}>{total} records</span>
      </div>

      <div className="card-solid fade-up stagger-2" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                {['Date & time', 'Product', 'Type', 'Quantity', 'Before → After', 'By', 'Notes'].map(h => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 10 }).map((_, i) => (
                    <tr key={i}>{Array.from({ length: 7 }).map((_, j) => (
                      <td key={j}><div className="skeleton" style={{ height: 13, width: j === 1 ? 160 : 70 }} /></td>
                    ))}</tr>
                  ))
                : transactions.map(t => {
                    const cfg = TYPE_CONFIG[t.type];
                    const Icon = cfg.icon;
                    return (
                      <tr key={t.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <p style={{ fontSize: 12, color: 'var(--wheat)' }}>{format(new Date(t.createdAt), 'dd MMM yy')}</p>
                          <p style={{ fontSize: 10, color: 'var(--sand)', opacity: 0.6 }}>{format(new Date(t.createdAt), 'HH:mm')}</p>
                        </td>
                        <td>
                          <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--cream)' }}>{t.product?.name}</p>
                          <p style={{ fontSize: 10, color: 'var(--sand)', fontFamily: "'DM Mono', monospace", opacity: 0.7 }}>{t.product?.sku}</p>
                        </td>
                        <td>
                          <span className={cfg.badge} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Icon size={10} />{cfg.label}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: 'var(--cream)' }}>{String(t.quantity)}</td>
                        <td>
                          <span style={{ fontSize: 12, fontFamily: "'DM Mono', monospace", color: 'var(--sand)' }}>
                            {String(t.qtyBefore)} → <span style={{ color: 'var(--wheat)' }}>{String(t.qtyAfter)}</span>
                          </span>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--sand)' }}>{t.user?.name}</td>
                        <td style={{ fontSize: 12, color: 'var(--sand)', opacity: 0.7, maxWidth: 160 }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>{t.notes || '—'}</span>
                        </td>
                      </tr>
                    );
                  })
              }
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--sand)', opacity: 0.7 }}>Page {page} of {totalPages}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary" style={{ padding: '5px 14px', fontSize: 12 }}>Previous</button>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= totalPages} className="btn-secondary" style={{ padding: '5px 14px', fontSize: 12 }}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
