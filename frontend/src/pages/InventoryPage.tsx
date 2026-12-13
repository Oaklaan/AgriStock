// src/pages/InventoryPage.tsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useReactTable, getCoreRowModel, flexRender, createColumnHelper } from '@tanstack/react-table';
import { Search, Plus, Package, Filter, X } from 'lucide-react';
import { useCreateProduct, useProducts, useUpdateStock } from '../hooks/useProducts';
import { productsApi } from '../services/api';
import type { CreateProductInput, Product, ProductOptions } from '../types';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '../store/authStore';
import { getStockStatus } from '../utils/stockStatus';

const col = createColumnHelper<Product>();

// Product category images from Unsplash
const CATEGORY_IMAGES: Record<string, string> = {
  'Irrigation':               'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=80&q=60&auto=format&fit=crop',
  'Fertilizers & Chemicals':  'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=80&q=60&auto=format&fit=crop',
  'Power Equipment':          'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=80&q=60&auto=format&fit=crop',
  'Hand Tools':               'https://images.unsplash.com/photo-1416664030468-6e00bc1f6232?w=80&q=60&auto=format&fit=crop',
  'Seeds & Planting':         'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=80&q=60&auto=format&fit=crop',
};

const HEADER_IMG = 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=1400&q=70&auto=format&fit=crop';

function CreateProductModal({
  options,
  optionsLoading,
  optionsError,
  isPending,
  onClose,
  onSubmit,
}: {
  options?: ProductOptions;
  optionsLoading: boolean;
  optionsError: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (data: CreateProductInput) => void;
}) {
  const { register, handleSubmit } = useForm<CreateProductInput>({
    defaultValues: {
      sku: '',
      name: '',
      description: '',
      categoryId: '',
      supplierId: '',
      warehouseId: '',
      unitOfMeasure: '',
      qtyOnHand: 0,
      reorderPoint: 0,
      reorderQty: 0,
      unitCost: 0,
      sellingPrice: 0,
    },
  });

  const hasOptions = Boolean(
    options?.categories.length && options.suppliers.length && options.warehouses.length
  );
  const submit = (data: CreateProductInput) => {
    onSubmit({
      ...data,
      sku: data.sku.trim(),
      name: data.name.trim(),
      unitOfMeasure: data.unitOfMeasure.trim(),
      description: data.description?.trim() || undefined,
    });
  };

  const labelStyle = { display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--sand)' } as const;
  const inputStyle = { display: 'block', marginTop: 6 } as const;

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
        aria-labelledby="create-product-title"
        className="card-solid fade-up"
        onClick={(event) => event.stopPropagation()}
        style={{ width: '100%', maxWidth: 720, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <h2 id="create-product-title" style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, color: 'var(--cream)' }}>Add product</h2>
            <p style={{ fontSize: 12, color: 'var(--sand)', marginTop: 4 }}>Enter product details to add it to inventory.</p>
          </div>
          <button type="button" className="btn-secondary" aria-label="Close" onClick={onClose} style={{ padding: 7 }}>
            <X size={16} />
          </button>
        </div>

        {optionsLoading && <p role="status" style={{ fontSize: 12, color: 'var(--sand)', marginBottom: 14 }}>Loading categories, suppliers, and warehouses…</p>}
        {optionsError && <p role="alert" style={{ fontSize: 12, color: '#e88878', marginBottom: 14 }}>Could not load product options. Close the form and try again.</p>}
        {!optionsLoading && !optionsError && !hasOptions && (
          <p role="alert" style={{ fontSize: 12, color: '#e88878', marginBottom: 14 }}>
            Add at least one category, active supplier, and active warehouse before creating a product.
          </p>
        )}

        <form onSubmit={handleSubmit(submit)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            <label style={labelStyle}>
              Product name *
              <input {...register('name', { required: true, minLength: 2, maxLength: 200 })} className="input" required minLength={2} maxLength={200} style={inputStyle} />
            </label>
            <label style={labelStyle}>
              SKU *
              <input {...register('sku', { required: true, minLength: 3, maxLength: 50 })} className="input" required minLength={3} maxLength={50} style={inputStyle} placeholder="e.g. IRR-PIPE-25MM" />
            </label>
            <label style={labelStyle}>
              Category *
              <select {...register('categoryId', { required: true })} className="input" required style={inputStyle} disabled={!hasOptions}>
                <option value="">Select a category</option>
                {options?.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label style={labelStyle}>
              Supplier *
              <select {...register('supplierId', { required: true })} className="input" required style={inputStyle} disabled={!hasOptions}>
                <option value="">Select a supplier</option>
                {options?.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
              </select>
            </label>
            <label style={labelStyle}>
              Warehouse *
              <select {...register('warehouseId', { required: true })} className="input" required style={inputStyle} disabled={!hasOptions}>
                <option value="">Select a warehouse</option>
                {options?.warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
              </select>
            </label>
            <label style={labelStyle}>
              Unit of measure *
              <input {...register('unitOfMeasure', { required: true, minLength: 1 })} className="input" required style={inputStyle} placeholder="e.g. pcs, kg, liters" />
            </label>
            <label style={labelStyle}>
              Initial stock
              <input {...register('qtyOnHand', { valueAsNumber: true, min: 0 })} type="number" min="0" step="0.001" className="input" style={inputStyle} />
            </label>
            <label style={labelStyle}>
              Reorder point
              <input {...register('reorderPoint', { valueAsNumber: true, min: 0 })} type="number" min="0" step="0.001" className="input" style={inputStyle} />
            </label>
            <label style={labelStyle}>
              Reorder quantity
              <input {...register('reorderQty', { valueAsNumber: true, min: 0 })} type="number" min="0" step="0.001" className="input" style={inputStyle} />
            </label>
            <label style={labelStyle}>
              Unit cost (₹)
              <input {...register('unitCost', { valueAsNumber: true, min: 0 })} type="number" min="0" step="0.01" className="input" style={inputStyle} />
            </label>
            <label style={labelStyle}>
              Selling price (₹)
              <input {...register('sellingPrice', { valueAsNumber: true, min: 0 })} type="number" min="0" step="0.01" className="input" style={inputStyle} />
            </label>
            <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
              Description
              <textarea {...register('description')} className="input" rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
            <button
              type="submit"
              className="btn-primary"
              disabled={isPending || optionsLoading || optionsError || !hasOptions}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              {isPending ? 'Adding product…' : 'Add product'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function StockBar({ qty, reorder }: { qty: number; reorder: number }) {
  const max   = Math.max(reorder * 3, qty, 1);
  const pct   = Math.min(100, (qty / max) * 100);
  const color = qty <= 0 ? '#e88878' : qty <= reorder ? 'var(--amber-warm)' : 'var(--moss)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, borderRadius: 99, background: color, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 600, color, minWidth: 28, textAlign: 'right' }}>{qty}</span>
    </div>
  );
}

function StockUpdateModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const { mutate, isPending } = useUpdateStock();
  const { register, handleSubmit, watch } = useForm({ defaultValues: { type: 'INBOUND', quantity: 1, notes: '' } });
  const movementType = watch('type');

  const onSubmit = (data: any) =>
    mutate({ id: product.id, ...data, quantity: Number(data.quantity) }, { onSuccess: onClose });

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }} onClick={onClose}>
      <div className="card-solid fade-up" style={{ width: '100%', maxWidth: 400, padding: 24 }} onClick={e => e.stopPropagation()}>

        {/* Product header with category image */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'flex-start' }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12, overflow: 'hidden', flexShrink: 0,
            backgroundImage: `url(${CATEGORY_IMAGES[product.category?.name ?? ''] ?? ''})`,
            backgroundSize: 'cover', backgroundPosition: 'center',
            background: CATEGORY_IMAGES[product.category?.name ?? ''] ? undefined : 'var(--clay)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {!CATEGORY_IMAGES[product.category?.name ?? ''] && <Package size={20} style={{ color: 'var(--sand)' }} />}
          </div>
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 16, color: 'var(--cream)', marginBottom: 2 }}>{product.name}</h2>
            <p style={{ fontSize: 11, color: 'var(--sand)', fontFamily: "'DM Mono', monospace" }}>{product.sku}</p>
          </div>
        </div>

        {/* Current stock indicator */}
        <div style={{ padding: '10px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', marginBottom: 18 }}>
          <p style={{ fontSize: 11, color: 'var(--sand)', marginBottom: 4 }}>Current stock</p>
          <StockBar qty={Number(product.qtyOnHand)} reorder={Number(product.reorderPoint)} />
          <p style={{ fontSize: 10, color: 'var(--sand)', opacity: 0.6, marginTop: 4 }}>Reorder point: {String(product.reorderPoint)} {product.unitOfMeasure}</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--sand)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Transaction type</label>
            <select {...register('type')} className="input">
              <option value="INBOUND">Inbound — received from supplier</option>
              <option value="OUTBOUND">Outbound — dispatched / sold</option>
              <option value="ADJUSTMENT">Set counted stock</option>
              <option value="RETURN">Customer return</option>
              <option value="DAMAGED">Damaged / write-off</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--sand)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {movementType === 'ADJUSTMENT' ? 'Counted stock' : 'Quantity'} ({product.unitOfMeasure})
            </label>
              <input {...register('quantity', { required: true, min: movementType === 'ADJUSTMENT' ? 0 : 0.001 })} type="number" step="0.001" min={movementType === 'ADJUSTMENT' ? 0 : 0.001} className="input" />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--sand)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Notes (optional)</label>
            <input {...register('notes')} type="text" className="input" placeholder="e.g. PO-12345 from AgroSupplies" />
          </div>
          <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
            <button type="submit" disabled={isPending} className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
              {isPending ? 'Updating...' : 'Update stock'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function InventoryPage() {
  const role = useAuthStore((state) => state.user?.role);
  const [search, setSearch]             = useState('');
  const [selectedProduct, setSelected]  = useState<Product | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [page, setPage]                 = useState(1);

  const { data, isLoading } = useProducts({ search, page, limit: 20 });
  const { data: productOptions, isLoading: optionsLoading, isError: optionsError } = useQuery({
    queryKey: ['products', 'options'],
    queryFn: productsApi.options,
    enabled: isCreateOpen,
  });
  const createProduct = useCreateProduct();
  const products: Product[] = data?.data ?? [];
  const total: number       = data?.total ?? 0;
  const totalPages          = Math.ceil(total / 20);

  const columns = [
    col.accessor(row => row, {
      id: 'product',
      header: 'Product',
      cell: info => {
        const p = info.getValue();
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10, overflow: 'hidden', flexShrink: 0,
              backgroundImage: `url(${CATEGORY_IMAGES[p.category?.name ?? ''] ?? ''})`,
              backgroundSize: 'cover', backgroundPosition: 'center',
              background: CATEGORY_IMAGES[p.category?.name ?? ''] ? undefined : 'var(--clay)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {!CATEGORY_IMAGES[p.category?.name ?? ''] && <Package size={14} style={{ color: 'var(--sand)' }} />}
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--cream)' }}>{p.name}</p>
              <p style={{ fontSize: 11, color: 'var(--sand)', fontFamily: "'DM Mono', monospace", opacity: 0.75 }}>{p.sku}</p>
            </div>
          </div>
        );
      },
    }),
    col.accessor(row => row.category?.name, { id: 'category', header: 'Category',
      cell: info => <span style={{ fontSize: 12, color: 'var(--sand)' }}>{info.getValue()}</span> }),
    col.accessor(row => ({ qty: Number(row.qtyOnHand), reorder: Number(row.reorderPoint), unit: row.unitOfMeasure }), {
      id: 'stock', header: 'Stock level',
      cell: info => {
        const { qty, reorder, unit } = info.getValue();
        return (
          <div style={{ minWidth: 120 }}>
            <StockBar qty={qty} reorder={reorder} />
            <p style={{ fontSize: 10, color: 'var(--sand)', opacity: 0.55, marginTop: 2 }}>reorder at {reorder} {unit}</p>
          </div>
        );
      },
    }),
    col.accessor(row => ({ qty: Number(row.qtyOnHand), reorder: Number(row.reorderPoint) }), {
      id: 'status', header: 'Status',
      cell: info => {
        const { qty, reorder } = info.getValue();
        const status = getStockStatus(qty, reorder);
        if (status === 'out') return <span className="badge-red">Out of stock</span>;
        if (status === 'low') return <span className="badge-amber">Low stock</span>;
        return <span className="badge-green">In stock</span>;
      },
    }),
    col.accessor('unitCost', { header: 'Unit cost',
      cell: info => <span style={{ fontSize: 12, color: 'var(--wheat)' }}>₹{Number(info.getValue()).toLocaleString('en-IN')}</span> }),
    col.accessor(row => row, { id: 'action', header: '',
      cell: info => (
        <button onClick={() => setSelected(info.getValue())} className="btn-secondary" style={{ padding: '5px 14px', fontSize: 12 }}>
          Update
        </button>
      ),
    }),
  ];

  const table = useReactTable({ data: products, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* Page header with image banner */}
      <div style={{
        borderRadius: 18, overflow: 'hidden', position: 'relative', height: 120,
        backgroundImage: `url(${HEADER_IMG})`, backgroundSize: 'cover', backgroundPosition: 'center',
      }} className="fade-up">
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg, rgba(10,8,4,0.88) 0%, rgba(10,8,4,0.40) 100%)' }} />
        <div style={{ position: 'relative', zIndex: 1, padding: '22px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%' }}>
          <div>
            <h1 className="page-title" style={{ fontSize: 22 }}>Inventory</h1>
            <p style={{ fontSize: 13, color: 'var(--sand)', marginTop: 3, opacity: 0.8 }}>{total} products across all categories</p>
          </div>
          {role !== 'WAREHOUSE' && (
            <button className="btn-primary" onClick={() => setIsCreateOpen(true)} style={{ gap: 6 }}>
              <Plus size={15} /> Add product
            </button>
          )}
        </div>
      </div>

      {/* Search + filter bar */}
      <div className="fade-up stagger-1" style={{ display: 'flex', gap: 10 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--sand)', opacity: 0.5 }} />
          <input
            type="text" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input" placeholder="Search by name or SKU..."
            style={{ paddingLeft: 36 }}
          />
        </div>
        <button className="btn-secondary" style={{ gap: 6, flexShrink: 0 }}>
          <Filter size={14} /> Filter
        </button>
      </div>

      {/* Table */}
      <div className="card-solid fade-up stagger-2" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map(hg => (
                <tr key={hg.id}>
                  {hg.headers.map(h => (
                    <th key={h.id}>{flexRender(h.column.columnDef.header, h.getContext())}</th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      {columns.map((_, j) => (
                        <td key={j}><div className="skeleton" style={{ height: 14, width: j === 0 ? 180 : 80 }} /></td>
                      ))}
                    </tr>
                  ))
                : table.getRowModel().rows.map(row => (
                    <tr key={row.id}>
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                      ))}
                    </tr>
                  ))
              }
              {!isLoading && products.length === 0 && (
                <tr><td colSpan={columns.length} style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--sand)', opacity: 0.5 }}>
                  <Package size={32} style={{ margin: '0 auto 8px', display: 'block', opacity: 0.3 }} />
                  No products found
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--sand)', opacity: 0.7 }}>Page {page} of {totalPages} · {total} products</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary" style={{ padding: '5px 14px', fontSize: 12 }}>Previous</button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-secondary" style={{ padding: '5px 14px', fontSize: 12 }}>Next</button>
            </div>
          </div>
        )}
      </div>

      {selectedProduct && <StockUpdateModal product={selectedProduct} onClose={() => setSelected(null)} />}
      {isCreateOpen && (
        <CreateProductModal
          options={productOptions}
          optionsLoading={optionsLoading}
          optionsError={optionsError}
          isPending={createProduct.isPending}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={(formData) => createProduct.mutate(formData, {
            onSuccess: () => {
              setSearch('');
              setPage(1);
              setIsCreateOpen(false);
            },
          })}
        />
      )}
    </div>
  );
}
