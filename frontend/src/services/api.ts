// src/services/api.ts
import axios from 'axios';
import type { AuthResponse, CreateProductInput, ManagedUser, ProductOptions, RegistrationOptions, UserRole, Warehouse } from '../types';

// Use Vite's same-origin proxy in development so browser requests keep the
// current hostname (localhost or 127.0.0.1) and do not fail CORS checks.
const apiOrigin = import.meta.env.DEV
  ? ''
  : import.meta.env.VITE_API_URL || window.location.origin;

export const api = axios.create({
  baseURL: `${apiOrigin}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('agri_token');
  if (token) {
    config.headers = config.headers ?? {};
    (config.headers as Record<string, string>).Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('agri_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (data: { name: string; email: string; password: string; warehouseId: string }) =>
    api.post<AuthResponse>('/auth/register', data).then((r) => r.data),
  google: (credential: string, warehouseId?: string) =>
    api.post<AuthResponse>('/auth/google', { credential, warehouseId }).then((r) => r.data),
  providers: () =>
    api.get<{ googleClientId: string | null }>('/auth/providers').then((r) => r.data),
  registrationOptions: () =>
    api.get<RegistrationOptions>('/auth/registration-options').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

// ── User administration ───────────────────────────────
export const usersApi = {
  list: () => api.get<ManagedUser[]>('/users').then((r) => r.data),
  warehouses: () => api.get<Pick<Warehouse, 'id' | 'name'>[]>('/users/warehouses').then((r) => r.data),
  create: (data: { name: string; email: string; password: string; role: UserRole; warehouseId?: string }) =>
    api.post<ManagedUser>('/users', data).then((r) => r.data),
};

// ── Products ──────────────────────────────────────────
export const productsApi = {
  list: (params?: Record<string, any>) =>
    api.get('/products', { params }).then((r) => r.data),
  options: () =>
    api.get<ProductOptions>('/products/options').then((r) => r.data),
  get: (id: string) =>
    api.get(`/products/${id}`).then((r) => r.data),
  create: (data: CreateProductInput) =>
    api.post('/products', data).then((r) => r.data),
  updateStock: (id: string, data: { type: string; quantity: number; notes?: string }) =>
    api.put(`/products/${id}/stock`, data).then((r) => r.data),
  delete: (id: string) =>
    api.delete(`/products/${id}`).then((r) => r.data),
};

// ── Transactions ──────────────────────────────────────
export const transactionsApi = {
  list: (params?: Record<string, any>) =>
    api.get('/transactions', { params }).then((r) => r.data),
};

// ── Orders ────────────────────────────────────────────
export const ordersApi = {
  list: (params?: Record<string, any>) =>
    api.get('/orders', { params }).then((r) => r.data),
  create: (data: {
    type: 'PURCHASE' | 'SALES';
    supplierId?: string;
    paymentPhoto?: File;
    notes?: string;
    expectedAt?: string;
    items: { productId: string; quantity: number; unitPrice: number }[];
  }) => {
    if (data.type === 'SALES') {
      return api.post('/orders', data).then((r) => r.data);
    }

    const formData = new FormData();
    formData.set('type', data.type);
    if (data.supplierId) formData.set('supplierId', data.supplierId);
    if (data.notes) formData.set('notes', data.notes);
    if (data.expectedAt) formData.set('expectedAt', data.expectedAt);
    formData.set('items', JSON.stringify(data.items));
    if (data.paymentPhoto) formData.set('paymentPhoto', data.paymentPhoto);
    return api.post('/orders', formData).then((r) => r.data);
  },
  paymentProof: (id: string) =>
    api.get<Blob>(`/orders/${id}/payment-proof`, { responseType: 'blob' }).then((r) => r.data),
  complete: (id: string) =>
    api.post(`/orders/${id}/complete`).then((r) => r.data),
};

// ── Analytics ─────────────────────────────────────────
export const analyticsApi = {
  dashboard: () =>
    api.get('/analytics/dashboard').then((r) => r.data),
  stockByCategory: () =>
    api.get('/analytics/stock-by-category').then((r) => r.data),
  transactionsTrend: () =>
    api.get('/analytics/transactions-trend').then((r) => r.data),
  lowStock: () =>
    api.get('/analytics/low-stock').then((r) => r.data),
};
