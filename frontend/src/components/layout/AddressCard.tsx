// src/components/AddressCard.tsx
// Drop-in location component — used on Suppliers, Warehouses, Orders pages

import { useState } from 'react';
import { MapPin, Edit2, Copy, Check, Plus, ChevronDown, ChevronUp } from 'lucide-react';

export interface Address {
  id?: string;
  type: 'BILLING' | 'DELIVERY' | 'WAREHOUSE' | 'SUPPLIER' | 'OTHER';
  isDefault?: boolean;
  companyName?: string;
  line1: string;
  line2?: string;
  city: string;
  district?: string;
  state: string;
  pinCode: string;
  country?: string;
  phone?: string;
  email?: string;
  gstNumber?: string;
  latitude?: number;
  longitude?: number;
}

// ── Formatter — Indian postal standard ─────────────────────────
export function formatAddress(addr: Address): string[] {
  return [
    addr.companyName,
    addr.line1,
    addr.line2,
    [addr.city, addr.district].filter(Boolean).join(', ') + ` — ${formatPin(addr.pinCode)}`,
    `${addr.state}, ${addr.country ?? 'India'}`,
  ].filter(Boolean) as string[];
}

export function formatPin(pin: string): string {
  const clean = pin.replace(/\D/g, '').slice(0, 6);
  return clean.length === 6 ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean;
}

export function formatAddressSingleLine(addr: Address): string {
  return formatAddress(addr).join(', ');
}

// ── Type badge config ───────────────────────────────────────────
const TYPE_STYLES: Record<Address['type'], { label: string; style: React.CSSProperties }> = {
  BILLING:   { label: 'Billing',   style: { background: 'rgba(90,170,77,0.22)',  color: '#8fd180', border: '1px solid rgba(90,170,77,0.35)'  } },
  DELIVERY:  { label: 'Delivery',  style: { background: 'rgba(130,80,180,0.22)', color: '#c8a0f0', border: '1px solid rgba(130,80,180,0.35)' } },
  WAREHOUSE: { label: 'Warehouse', style: { background: 'rgba(32,112,168,0.22)', color: '#74b8e8', border: '1px solid rgba(32,112,168,0.38)' } },
  SUPPLIER:  { label: 'Supplier',  style: { background: 'rgba(184,120,32,0.22)', color: '#e09828', border: '1px solid rgba(184,120,32,0.38)' } },
  OTHER:     { label: 'Other',     style: { background: 'rgba(255,255,255,0.07)', color: '#c4a882', border: '1px solid rgba(255,255,255,0.12)' } },
};

// ── Single address display card ─────────────────────────────────
export function AddressCard({
  address,
  onEdit,
  onDelete,
  compact = false,
}: {
  address: Address;
  onEdit?: () => void;
  onDelete?: () => void;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const lines = formatAddress(address);
  const typeCfg = TYPE_STYLES[address.type];

  const handleCopy = () => {
    navigator.clipboard?.writeText(formatAddressSingleLine(address));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.09)',
      borderRadius: 14,
      padding: compact ? '12px 14px' : '16px 18px',
    }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '2px 9px', borderRadius: 99, fontSize: 10, fontWeight: 700,
            ...typeCfg.style,
          }}>
            <MapPin size={9} />
            {typeCfg.label}
          </span>
          {address.isDefault && (
            <span style={{
              padding: '2px 9px', borderRadius: 99, fontSize: 10, fontWeight: 700,
              background: 'rgba(90,170,77,0.18)', color: '#8fd180',
              border: '1px solid rgba(90,170,77,0.30)',
            }}>
              Default
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={handleCopy} style={{
            background: 'none', border: '1px solid rgba(255,255,255,0.10)',
            borderRadius: 7, padding: '3px 9px', cursor: 'pointer',
            fontSize: 11, color: '#c4a882', display: 'flex', alignItems: 'center', gap: 4,
            transition: 'all 0.15s',
          }}>
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          {onEdit && (
            <button onClick={onEdit} style={{
              background: 'none', border: '1px solid rgba(255,255,255,0.10)',
              borderRadius: 7, padding: '3px 9px', cursor: 'pointer',
              fontSize: 11, color: '#c4a882', display: 'flex', alignItems: 'center', gap: 4,
            }}>
              <Edit2 size={11} /> Edit
            </button>
          )}
        </div>
      </div>

      {/* Address lines */}
      <address style={{ fontStyle: 'normal' }}>
        {lines.map((line, i) => (
          <div key={i} style={{
            fontSize: i === 0 ? 14 : 12,
            fontWeight: i === 0 ? 600 : 400,
            color: i === 0 ? '#f5ead6' : '#e0c99a',
            lineHeight: 1.85,
          }}>
            {line}
          </div>
        ))}
      </address>

      {/* Contact + GST */}
      {!compact && (address.phone || address.email || address.gstNumber) && (
        <div style={{
          marginTop: 10, paddingTop: 10,
          borderTop: '1px solid rgba(255,255,255,0.07)',
          display: 'flex', flexDirection: 'column', gap: 3,
        }}>
          {address.phone && (
            <span style={{ fontSize: 11, color: '#c4a882', opacity: 0.8 }}>📞 {address.phone}</span>
          )}
          {address.email && (
            <span style={{ fontSize: 11, color: '#c4a882', opacity: 0.8 }}>✉ {address.email}</span>
          )}
          {address.gstNumber && (
            <span style={{ fontSize: 11, color: '#c4a882', opacity: 0.8, fontFamily: 'monospace' }}>
              GST: {address.gstNumber}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Multi-address block ─────────────────────────────────────────
export function AddressBlock({
  addresses,
  onAdd,
  onEdit,
  title = 'Addresses',
}: {
  addresses: Address[];
  onAdd?: () => void;
  onEdit?: (addr: Address) => void;
  title?: string;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div style={{
      background: 'rgba(28,20,9,0.8)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 18,
      overflow: 'hidden',
    }}>
      {/* Header */}
      <button
        onClick={() => setExpanded(v => !v)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px', background: 'none', border: 'none', cursor: 'pointer',
          borderBottom: expanded ? '1px solid rgba(255,255,255,0.07)' : 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MapPin size={14} style={{ color: '#5aaa4d' }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: '#f5ead6' }}>{title}</span>
          <span style={{
            padding: '1px 8px', borderRadius: 99, fontSize: 10, fontWeight: 700,
            background: 'rgba(255,255,255,0.08)', color: '#c4a882',
          }}>
            {addresses.length}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {onAdd && (
            <button
              onClick={e => { e.stopPropagation(); onAdd(); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(90,170,77,0.35)',
                background: 'rgba(90,170,77,0.14)', color: '#8fd180',
                fontSize: 11, fontWeight: 600, cursor: 'pointer',
              }}
            >
              <Plus size={11} /> Add
            </button>
          )}
          {expanded ? <ChevronUp size={14} style={{ color: '#c4a882' }} /> : <ChevronDown size={14} style={{ color: '#c4a882' }} />}
        </div>
      </button>

      {/* Address list */}
      {expanded && (
        <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {addresses.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: '#c4a882', opacity: 0.5, fontSize: 13 }}>
              No addresses added yet
            </div>
          ) : (
            addresses.map((addr, i) => (
              <AddressCard
                key={addr.id ?? i}
                address={addr}
                onEdit={onEdit ? () => onEdit(addr) : undefined}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── Address form component ──────────────────────────────────────
const INDIA_STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat',
  'Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh',
  'Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab',
  'Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal','Delhi','Jammu & Kashmir','Ladakh',
  'Chandigarh','Puducherry','Andaman & Nicobar Islands','Dadra & Nagar Haveli',
];

export function AddressForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<Address>;
  onSave: (addr: Address) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<Partial<Address>>({
    type: 'BILLING',
    country: 'India',
    isDefault: false,
    ...initial,
  });

  const set = (key: keyof Address, val: any) =>
    setForm(f => ({ ...f, [key]: val }));

  const handlePinInput = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    set('pinCode', clean);
  };

  const handleGSTInput = (val: string) => {
    set('gstNumber', val.toUpperCase().slice(0, 15));
  };

  const handleSubmit = () => {
    if (!form.line1 || !form.city || !form.state || !form.pinCode) return;
    onSave(form as Address);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', borderRadius: 10,
    fontSize: 13, fontFamily: 'inherit',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.10)',
    color: '#f5ead6', outline: 'none',
  };
  const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: 11, fontWeight: 600,
    color: '#c4a882', letterSpacing: '0.06em',
    textTransform: 'uppercase', marginBottom: 5,
  };

  return (
    <div style={{
      background: '#1c1409',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 18, padding: 24,
    }}>
      <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: '#f5ead6', marginBottom: 18 }}>
        {initial?.id ? 'Edit address' : 'Add address'}
      </h3>

      {/* Type selector */}
      <div style={{ marginBottom: 18 }}>
        <span style={labelStyle}>Address type</span>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {(Object.keys(TYPE_STYLES) as Address['type'][]).map(t => (
            <button
              key={t}
              onClick={() => set('type', t)}
              style={{
                padding: '5px 14px', borderRadius: 8, fontSize: 12, fontWeight: 500,
                cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                ...(form.type === t
                  ? { ...TYPE_STYLES[t].style, background: TYPE_STYLES[t].style.background }
                  : { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)', color: '#c4a882' }
                ),
              }}
            >
              {TYPE_STYLES[t].label}
            </button>
          ))}
        </div>
      </div>

      {/* Company name */}
      <div style={{ marginBottom: 14 }}>
        <label style={labelStyle}>Company / Person name</label>
        <input style={inputStyle} placeholder="AgroSupplies India Pvt Ltd" value={form.companyName ?? ''} onChange={e => set('companyName', e.target.value)} />
      </div>

      {/* Line 1 */}
      <div style={{ marginBottom: 14 }}>
        <label style={labelStyle}>Address line 1 — Plot / Survey / Flat no. *</label>
        <input style={inputStyle} placeholder="Plot 14, MIDC Industrial Area, Phase II" value={form.line1 ?? ''} onChange={e => set('line1', e.target.value)} />
      </div>

      {/* Line 2 */}
      <div style={{ marginBottom: 14 }}>
        <label style={labelStyle}>Address line 2 — Area / Locality / Village</label>
        <input style={inputStyle} placeholder="Pimpri-Chinchwad" value={form.line2 ?? ''} onChange={e => set('line2', e.target.value)} />
      </div>

      {/* City + District + PIN */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 14 }}>
        <div>
          <label style={labelStyle}>City / Taluka *</label>
          <input style={inputStyle} placeholder="Pune" value={form.city ?? ''} onChange={e => set('city', e.target.value)} />
        </div>
        <div>
          <label style={labelStyle}>District</label>
          <input style={inputStyle} placeholder="Pune District" value={form.district ?? ''} onChange={e => set('district', e.target.value)} />
        </div>
        <div>
          <label style={labelStyle}>PIN code *</label>
          <input
            style={{ ...inputStyle, fontFamily: 'monospace', letterSpacing: '0.05em' }}
            placeholder="411 018" value={form.pinCode ?? ''} onChange={e => handlePinInput(e.target.value)}
            maxLength={7}
          />
        </div>
      </div>

      {/* State + Country */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
        <div>
          <label style={labelStyle}>State *</label>
          <select style={{ ...inputStyle }} value={form.state ?? ''} onChange={e => set('state', e.target.value)}>
            <option value="">Select state</option>
            {INDIA_STATES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>Country</label>
          <select style={{ ...inputStyle }} value={form.country ?? 'India'} onChange={e => set('country', e.target.value)}>
            <option>India</option>
            <option>Other</option>
          </select>
        </div>
      </div>

      {/* Phone + GST */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
        <div>
          <label style={labelStyle}>Phone number</label>
          <input style={inputStyle} type="tel" placeholder="+91 98765 43210" value={form.phone ?? ''} onChange={e => set('phone', e.target.value)} />
        </div>
        <div>
          <label style={labelStyle}>GST number (optional)</label>
          <input
            style={{ ...inputStyle, fontFamily: 'monospace', fontSize: 12 }}
            placeholder="27AABCA1234A1Z5" maxLength={15}
            value={form.gstNumber ?? ''} onChange={e => handleGSTInput(e.target.value)}
          />
          <span style={{ fontSize: 10, color: '#c4a882', opacity: 0.6, marginTop: 3, display: 'block' }}>15-character GSTIN</span>
        </div>
      </div>

      {/* Default checkbox + buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button onClick={handleSubmit} style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '9px 18px', borderRadius: 12, border: 'none', cursor: 'pointer',
          background: 'linear-gradient(135deg, #5aaa4d, #3a7a30)',
          color: '#fff', fontSize: 13, fontWeight: 600, fontFamily: 'inherit',
          boxShadow: '0 2px 12px rgba(58,122,48,0.35)',
        }}>
          Save address
        </button>
        {onCancel && (
          <button onClick={onCancel} style={{
            padding: '9px 18px', borderRadius: 12, cursor: 'pointer',
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)',
            color: '#c4a882', fontSize: 13, fontFamily: 'inherit',
          }}>
            Cancel
          </button>
        )}
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#c4a882', cursor: 'pointer', marginLeft: 'auto' }}>
          <input
            type="checkbox"
            checked={form.isDefault ?? false}
            onChange={e => set('isDefault', e.target.checked)}
          />
          Set as default address
        </label>
      </div>
    </div>
  );
}
