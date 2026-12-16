// src/types/index.ts

export type UserRole = 'ADMIN' | 'MANAGER' | 'WAREHOUSE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  warehouseId: string | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegistrationOptions {
  warehouses: Pick<Warehouse, 'id' | 'name'>[];
}

export interface ManagedUser extends Pick<User, 'id' | 'name' | 'email' | 'role'> {
  isActive: boolean;
  warehouse: Pick<Warehouse, 'id' | 'name'> | null;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  categoryId: string;
  supplierId: string;
  warehouseId: string;
  unitOfMeasure: string;
  qtyOnHand: number;
  reorderPoint: number;
  reorderQty: number;
  unitCost: number;
  sellingPrice: number;
  imageUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category?: Category;
  supplier?: Supplier;
  warehouse?: Warehouse;
}

export interface ProductOptions {
  categories: Category[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
}

export interface CreateProductInput {
  sku: string;
  name: string;
  description?: string;
  categoryId: string;
  supplierId: string;
  warehouseId: string;
  unitOfMeasure: string;
  qtyOnHand: number;
  reorderPoint: number;
  reorderQty: number;
  unitCost: number;
  sellingPrice: number;
}

export type TransactionType = 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGED';

export interface Transaction {
  id: string;
  productId: string;
  type: TransactionType;
  quantity: number;
  qtyBefore: number;
  qtyAfter: number;
  unitCost?: number;
  orderId?: string;
  performedBy: string;
  notes?: string;
  createdAt: string;
  product?: Pick<Product, 'id' | 'name' | 'sku'>;
  user?: Pick<User, 'id' | 'name'>;
}

export type OrderType   = 'PURCHASE' | 'SALES';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';

export interface Order {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  supplierId?: string;
  createdBy: string;
  totalAmount: number;
  hasPaymentProof?: boolean;
  notes?: string;
  expectedAt?: string;
  completedAt?: string;
  createdAt: string;
  supplier?: Supplier;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  product?: Pick<Product, 'id' | 'name' | 'sku'>;
}

// API response wrappers
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

// Analytics
export interface DashboardStats {
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalOrders: number;
  inventoryValue: number;
}

export interface StockByCategoryItem {
  category: string;
  totalQty: number;
  productCount: number;
}

export interface TransactionTrendItem {
  date: string;
  inbound: number;
  outbound: number;
}

// WebSocket
export type StockAlertType = 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface StockAlert {
  productId: string;
  name: string;
  qtyOnHand: number;
  reorderPoint: number;
  alertType: StockAlertType;
  timestamp: string;
}
