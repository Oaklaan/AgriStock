// src/pages/OrdersPage.tsx
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ordersApi, productsApi } from '../services/api';
import { format } from 'date-fns';
import { Check, Image, Plus, ShoppingCart, TrendingDown, TrendingUp, X } from 'lucide-react';
import { toast } from 'sonner';
import type { FormEvent } from 'react';
import type { Order, OrderStatus, Product, Supplier } from '../types';
import { useAuthStore } from '../store/authStore';

const HEADER_IMG = 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=1400&q=70&auto=format&fit=crop';

const STATUS_CONFIG: Record<OrderStatus, string> = {
  PENDING:    'badge-amber',
  CONFIRMED:  'badge-blue',
  PROCESSING: 'badge-blue',
  COMPLETED:  'badge-green',
  CANCELLED:  'badge-gray',
};

interface DraftOrderItem {
  productId: string;
  quantity: string;
  unitPrice: string;
}

interface CreateOrderData {
  type: 'PURCHASE' | 'SALES';
  supplierId?: string;
  paymentPhoto?: File;
  notes?: string;
  expectedAt?: string;
  items: { productId: string; quantity: number; unitPrice: number }[];
}

const MAX_PAYMENT_PHOTO_SIZE = 5 * 1024 * 1024;

function NewOrderModal({
  products,
  productsLoading,
  productsError,
  suppliers,
  suppliersLoading,
  suppliersError,
  isPending,
  onClose,
  onSubmit,
}: {
  products: Product[];
  productsLoading: boolean;
  productsError: boolean;
  suppliers: Supplier[];
  suppliersLoading: boolean;
  suppliersError: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (data: CreateOrderData) => void;
}) {
  const [type, setType] = useState<'PURCHASE' | 'SALES'>('PURCHASE');
  const [supplierId, setSupplierId] = useState('');
  const [paymentPhoto, setPaymentPhoto] = useState<File | null>(null);
  const [expectedAt, setExpectedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftOrderItem[]>([
    { productId: '', quantity: '1', unitPrice: '' },
  ]);

  const availableProducts = products.filter((product) =>
    type !== 'PURCHASE' || !supplierId || product.supplierId === supplierId
  );

  const changeType = (nextType: 'PURCHASE' | 'SALES') => {
    setType(nextType);
    if (nextType === 'SALES') setPaymentPhoto(null);
    setItems((current) => current.map((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      return {
        ...item,
        unitPrice: product
          ? String(nextType === 'PURCHASE' ? product.unitCost : product.sellingPrice)
          : item.unitPrice,
      };
    }));
  };

  const changeSupplier = (nextSupplierId: string) => {
    setSupplierId(nextSupplierId);
    setItems((current) => current.map((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      if (product && product.supplierId !== nextSupplierId) {
        return { ...item, productId: '', unitPrice: '' };
      }
      return item;
    }));
  };

  const changeProduct = (index: number, productId: string) => {
    const product = products.find((candidate) => candidate.id === productId);
    setItems((current) => current.map((item, itemIndex) =>
      itemIndex === index
        ? {
            ...item,
            productId,
            unitPrice: product
              ? String(type === 'PURCHASE' ? product.unitCost : product.sellingPrice)
              : '',
          }
        : item
    ));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({
      type,
      ...(type === 'PURCHASE' && supplierId ? { supplierId } : {}),
      ...(type === 'PURCHASE' && paymentPhoto ? { paymentPhoto } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(expectedAt ? { expectedAt: new Date(`${expectedAt}T00:00:00`).toISOString() } : {}),
      items: items.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
    });
  };

  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 50, padding: 16,
        background: 'rgba(0,0,0,0.72)', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-order-title"
        className="card-solid fade-up"
        onClick={(event) => event.stopPropagation()}
        style={{ width: '100%', maxWidth: 680, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <h2 id="new-order-title" style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, color: 'var(--cream)' }}>Create order</h2>
            <p style={{ fontSize: 12, color: 'var(--sand)', marginTop: 4 }}>Enter the order type and at least one product.</p>
          </div>
          <button type="button" className="btn-secondary" aria-label="Close" onClick={onClose} style={{ padding: 7 }}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Order type *
              <select
                value={type}
                onChange={(event) => changeType(event.target.value as 'PURCHASE' | 'SALES')}
                className="input"
                style={{ display: 'block', marginTop: 6 }}
              >
                <option value="PURCHASE">Purchase</option>
                <option value="SALES">Sales</option>
              </select>
            </label>
            {type === 'PURCHASE' && (
              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
                Supplier *
                <select
                  value={supplierId}
                  onChange={(event) => changeSupplier(event.target.value)}
                  className="input"
                  required
                  disabled={suppliersLoading || suppliersError}
                  style={{ display: 'block', marginTop: 6 }}
                >
                  <option value="">
                    {suppliersLoading ? 'Loading suppliers…' : suppliersError ? 'Could not load suppliers' : 'Select a supplier'}
                  </option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {type === 'PURCHASE' && (
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Payment photo *
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                onChange={(event) => setPaymentPhoto(event.target.files?.[0] ?? null)}
                className="input"
                style={{ display: 'block', marginTop: 6 }}
              />
              <span style={{ display: 'block', marginTop: 5, fontSize: 11, fontWeight: 400 }}>
                Upload a payment screenshot or photo (JPEG, PNG, or WebP; up to 5 MB).
              </span>
              {paymentPhoto && (
                <span style={{ display: 'block', marginTop: 4, fontSize: 11, fontWeight: 400 }}>
                  {paymentPhoto.name} ({(paymentPhoto.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              )}
              {paymentPhoto && paymentPhoto.size > MAX_PAYMENT_PHOTO_SIZE && (
                <span role="alert" style={{ display: 'block', marginTop: 4, color: '#e88878' }}>
                  The payment photo must be 5 MB or smaller.
                </span>
              )}
            </label>
          )}

          {items.map((item, index) => (
            <div key={index} style={{ padding: 14, borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--wheat)' }}>Item {index + 1}</span>
                {items.length > 1 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                    style={{ padding: '4px 9px', fontSize: 11 }}
                  >
                    Remove
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
                <label style={{ gridColumn: 'span 2', fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
                  Product *
                  <select
                    value={item.productId}
                    onChange={(event) => changeProduct(index, event.target.value)}
                    className="input"
                    required
                    disabled={productsLoading || productsError || (type === 'PURCHASE' && !supplierId)}
                    style={{ display: 'block', marginTop: 6 }}
                  >
                    <option value="">
                      {type === 'PURCHASE' && !supplierId ? 'Select a supplier first' : 'Select a product'}
                    </option>
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>{product.name} ({product.sku})</option>
                    ))}
                  </select>
                </label>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
                  Quantity *
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    required
                    value={item.quantity}
                    onChange={(event) => setItems((current) => current.map((entry, itemIndex) =>
                      itemIndex === index ? { ...entry, quantity: event.target.value } : entry
                    ))}
                    className="input"
                    style={{ display: 'block', marginTop: 6 }}
                  />
                </label>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
                  Unit price (₹) *
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={item.unitPrice}
                    onChange={(event) => setItems((current) => current.map((entry, itemIndex) =>
                      itemIndex === index ? { ...entry, unitPrice: event.target.value } : entry
                    ))}
                    className="input"
                    style={{ display: 'block', marginTop: 6 }}
                  />
                </label>
              </div>
            </div>
          ))}

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setItems((current) => [...current, { productId: '', quantity: '1', unitPrice: '' }])}
            style={{ alignSelf: 'flex-start', gap: 6 }}
          >
            <Plus size={14} /> Add item
          </button>

          {productsLoading && <p style={{ fontSize: 12, color: 'var(--sand)' }}>Loading products…</p>}
          {productsError && <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>Could not load products. Please close and try again.</p>}
          {!productsLoading && !productsError && products.length === 0 && (
            <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>Add a product to inventory before creating an order.</p>
          )}
          {type === 'PURCHASE' && !suppliersLoading && !suppliersError && suppliers.length === 0 && (
            <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>No suppliers are available. Add a supplier before creating a purchase order.</p>
          )}
          {type === 'PURCHASE' && suppliersError && (
            <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>Could not load suppliers. Please close and try again.</p>
          )}
          {type === 'PURCHASE' && supplierId && !productsLoading && !productsError && availableProducts.length === 0 && (
            <p role="alert" style={{ fontSize: 12, color: '#e88878' }}>No products are linked to this supplier in your inventory.</p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Expected date
              <input
                type="date"
                value={expectedAt}
                onChange={(event) => setExpectedAt(event.target.value)}
                className="input"
                style={{ display: 'block', marginTop: 6 }}
              />
            </label>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--sand)' }}>
              Notes
              <input
                type="text"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className="input"
                maxLength={500}
                placeholder="Optional order notes"
                style={{ display: 'block', marginTop: 6 }}
              />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
            <button
              type="submit"
              className="btn-primary"
              disabled={
                isPending ||
                productsLoading ||
                productsError ||
                products.length === 0 ||
                (type === 'PURCHASE' && (
                  suppliersLoading ||
                  suppliersError ||
                  !supplierId ||
                  availableProducts.length === 0 ||
                  !paymentPhoto ||
                  paymentPhoto.size > MAX_PAYMENT_PHOTO_SIZE
                ))
              }
              style={{ flex: 1, justifyContent: 'center' }}
            >
              {isPending ? 'Creating order…' : 'Create order'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>
              Cancel
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function OrdersPage() {
  const role = useAuthStore((state) => state.user?.role);
  const [status, setStatus] = useState('');
  const [type,   setType]   = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders', status, type],
    queryFn:  () => ordersApi.list({ ...(status && { status }), ...(type && { type }) }),
  });

  const { data: productsResponse, isLoading: productsLoading, isError: productsError } = useQuery({
    queryKey: ['products', { limit: 1000 }],
    queryFn: () => productsApi.list({ limit: 1000 }),
    enabled: isCreateOpen,
  });
  const { data: productOptions, isLoading: suppliersLoading, isError: suppliersError } = useQuery({
    queryKey: ['products', 'options'],
    queryFn: productsApi.options,
    enabled: isCreateOpen,
  });
  const products: Product[] = productsResponse?.data ?? [];
  const suppliers: Supplier[] = productOptions?.suppliers ?? [];

  const createOrder = useMutation({
    mutationFn: (data: CreateOrderData) => ordersApi.create(data),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics', 'dashboard'] }),
      ]);
      setStatus('');
      setType('');
      setIsCreateOpen(false);
      toast.success('Order created successfully');
    },
    onError: (error) => {
      const message = isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : undefined;
      toast.error(message || 'Failed to create order');
    },
  });

  const completeOrder = useMutation({
    mutationFn: (id: string) => ordersApi.complete(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);
      toast.success('Order completed and inventory updated');
    },
    onError: (error) => {
      const message = isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : undefined;
      toast.error(message || 'Failed to complete order');
    },
  });

  const viewPaymentProof = async (orderId: string) => {
    const proofWindow = window.open('about:blank', '_blank');
    if (!proofWindow) {
      toast.error('Allow pop-ups to view the payment photo');
      return;
    }

    try {
      const url = URL.createObjectURL(await ordersApi.paymentProof(orderId));
      proofWindow.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      proofWindow.close();
      toast.error('Could not load the payment photo');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* Header banner */}
      <div style={{
        borderRadius: 18, overflow: 'hidden', position: 'relative', height: 120,
        backgroundImage: `url(${HEADER_IMG})`, backgroundSize: 'cover', backgroundPosition: 'center',
      }} className="fade-up">
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg, rgba(10,8,4,0.90) 0%, rgba(10,8,4,0.40) 100%)' }} />
        <div style={{ position: 'relative', zIndex: 1, padding: '22px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%' }}>
          <div>
            <h1 className="page-title" style={{ fontSize: 22 }}>Orders</h1>
            <p style={{ fontSize: 13, color: 'var(--sand)', marginTop: 3, opacity: 0.8 }}>Purchase &amp; sales orders</p>
          </div>
          {role !== 'WAREHOUSE' && (
            <button className="btn-primary" onClick={() => setIsCreateOpen(true)}>
              <Plus size={15} /> New order
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="fade-up stagger-1" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <select value={status} onChange={e => setStatus(e.target.value)} className="input" style={{ maxWidth: 180 }}>
          <option value="">All statuses</option>
          {['PENDING','CONFIRMED','PROCESSING','COMPLETED','CANCELLED'].map(s => (
            <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
          ))}
        </select>
        <select value={type} onChange={e => setType(e.target.value)} className="input" style={{ maxWidth: 160 }}>
          <option value="">All types</option>
          <option value="PURCHASE">Purchase</option>
          <option value="SALES">Sales</option>
        </select>
      </div>

      <div className="card-solid fade-up stagger-2" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                {['Order #','Type','Status','Supplier','Items','Total amount','Created','Expected','Payment proof','Actions'].map(h => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>{Array.from({ length: 10 }).map((_, j) => (
                      <td key={j}><div className="skeleton" style={{ height: 13, width: j === 0 ? 100 : 70 }} /></td>
                    ))}</tr>
                  ))
                : (orders as Order[]).map(order => (
                    <tr key={order.id}>
                      <td><span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--wheat)' }}>{order.orderNumber}</span></td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: order.type === 'PURCHASE' ? 'var(--lime)' : '#74b8e8' }}>
                          {order.type === 'PURCHASE' ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                          {order.type}
                        </span>
                      </td>
                      <td><span className={STATUS_CONFIG[order.status]}>{order.status}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--sand)' }}>{order.supplier?.name || '—'}</td>
                      <td style={{ textAlign: 'center', color: 'var(--wheat)', fontSize: 13, fontWeight: 600 }}>{order.items?.length ?? 0}</td>
                      <td style={{ fontWeight: 700, color: 'var(--cream)', fontFamily: "'DM Mono', monospace", fontSize: 12 }}>
                        ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--sand)' }}>{format(new Date(order.createdAt), 'dd MMM yy')}</td>
                      <td style={{ fontSize: 12, color: 'var(--sand)' }}>{order.expectedAt ? format(new Date(order.expectedAt), 'dd MMM yy') : '—'}</td>
                      <td>
                        {order.hasPaymentProof ? (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => viewPaymentProof(order.id)}
                            style={{ padding: '6px 9px', fontSize: 11, whiteSpace: 'nowrap' }}
                          >
                            <Image size={13} /> View
                          </button>
                        ) : '—'}
                      </td>
                      <td>
                        {role !== 'WAREHOUSE' && !['COMPLETED', 'CANCELLED'].includes(order.status) && (
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={completeOrder.isPending}
                            onClick={() => completeOrder.mutate(order.id)}
                            style={{ padding: '6px 9px', fontSize: 11, whiteSpace: 'nowrap' }}
                          >
                            <Check size={13} /> Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
              }
              {!isLoading && (orders as Order[]).length === 0 && (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--sand)', opacity: 0.5 }}>
                  <ShoppingCart size={32} style={{ margin: '0 auto 8px', display: 'block', opacity: 0.3 }} />
                  No orders found
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {isCreateOpen && (
        <NewOrderModal
          products={products}
          productsLoading={productsLoading}
          productsError={productsError}
          suppliers={suppliers}
          suppliersLoading={suppliersLoading}
          suppliersError={suppliersError}
          isPending={createOrder.isPending}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={(data) => createOrder.mutate(data)}
        />
      )}
    </div>
  );
}
