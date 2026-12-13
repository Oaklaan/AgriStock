# AgriInventory Architecture

## 1. Overview

AgriInventory is a warehouse and inventory management system for agricultural hardware operations. The application helps teams manage stock levels, supplier and purchase workflows, order tracking, user access, and operational alerts across one or more warehouses.

The system follows a layered architecture with:

- A React + TypeScript frontend for interactive dashboards and inventory workflows
- An Express + TypeScript backend for API orchestration, validation, authorization, and business logic
- PostgreSQL as the system of record via Prisma ORM
- Redis and Socket.IO for real-time stock alerts and multi-instance communication
- Docker Compose for local infrastructure and Kubernetes manifests for deployment readiness

## 2. High-Level Architecture

```text
┌─────────────────────────────────────────────────────────────────────┐
│                        Client Layer                                  │
│  React SPA (Vite)                                                  │
│  - Login / role-aware dashboard                                     │
│  - Inventory, transactions, orders, user management               │
│  - Zustand auth state + React Query data caching                   │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ HTTPS / REST + Socket.IO
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       API Layer (Express)                             │
│  backend/src/app.ts                                                 │
│  Routes: /api/v1/auth, products, transactions, orders, analytics     │
│  Middleware: CORS, Helmet, compression, rate limiting, JWT auth      │
│  Validation: Zod schemas                                            │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ Prisma client
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Data Layer                                    │
│  PostgreSQL                                                         │
│  Prisma schema models: User, Warehouse, Product, Transaction, Order  │
│  Common transactional operations via Prisma $transaction             │
└───────────────────────────────┬─────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  Real-Time & Supporting Services                     │
│  Redis for Socket.IO adapter                                        │
│  stock:alert notifications to warehouse/admin rooms                │
│  Logging, health checks, cache-backed websocket broadcasts           │
└─────────────────────────────────────────────────────────────────────┘
```

## 3. Deployment Topology

### Local development

- Docker Compose starts:
  - PostgreSQL on port 5432
  - Redis on port 6379
- The backend runs locally with `tsx watch src/server.ts` and listens on port 4000.
- The frontend runs with Vite and listens on port 5173.

### Production-oriented deployment

The repository includes Kubernetes manifests under `k8s/deployment.yaml` for:

- Backend deployment with two replicas
- Frontend deployment with two replicas
- Load-balanced services
- Ingress with TLS and WebSocket support
- Horizontal pod autoscaling for the API layer

The architecture assumes an API host such as `api.agri.yourdomain.com` and a frontend host such as `agri.yourdomain.com`.

## 4. Repository Layout

```text
agri-inventory/
├── README.md
├── docker-compose.yml
├── ARCHITECTURE.md
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts
│   │   └── migrations/
│   └── src/
│       ├── app.ts
│       ├── db.ts
│       ├── server.ts
│       ├── __tests__/
│       ├── middleware/
│       │   ├── auth.ts
│       │   ├── errorHandler.ts
│       │   └── logger.ts
│       ├── routes/
│       │   ├── analytics.ts
│       │   ├── auth.ts
│       │   ├── orders.ts
│       │   ├── products.ts
│       │   ├── transactions.ts
│       │   └── users.ts
│       └── socket/
│           ├── alertService.ts
│           └── socket.ts
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   ├── vitest.config.ts
│   ├── nginx.conf
│   └── src/
│       ├── App.tsx
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       ├── services/
│       ├── store/
│       ├── types/
│       └── utils/
├── k8s/
│   └── deployment.yaml
└── docker-compose.yml
```

## 5. Core Runtime Components

### 5.1 Frontend

The frontend is a Vite React application using:

- React 18
- TypeScript
- React Router
- TanStack Query for API data fetching and caching
- Zustand for authentication persistence
- Tailwind CSS for styling
- Socket.IO client for real-time updates
- Recharts for analytics visuals

Key routing in `frontend/src/App.tsx` exposes role-aware screens:

- `/login`
- `/dashboard`
- `/inventory`
- `/transactions`
- `/orders`
- `/users` (admin only)

The application also installs a global stock alert listener via `useStockAlerts`, which subscribes to `stock:alert` socket events and pushes user-facing warnings or errors.

### 5.2 Backend API

The backend bootstraps an Express application in `backend/src/app.ts` and starts an HTTP server in `backend/src/server.ts`.

It integrates the following middleware and route groups:

- Security headers (`helmet`)
- Cross-origin requests (`cors`)
- Response compression (`compression`)
- JSON parsing and URL-encoded form parsing
- HTTP logging via `morgan`
- Global rate limiting on `/api`
- Health check at `/health`

Route modules register domain resources:

- `auth.ts` — login, registration, JWT issuance, Google OAuth verification, user profile lookup
- `products.ts` — product listing, warehouse-scoped reads, stock adjustments, archive behavior
- `transactions.ts` — stock movement ledger queries
- `orders.ts` — purchase/sales order creation and listing
- `analytics.ts` — dashboard KPI aggregation and stock/category trend endpoints
- `users.ts` — admin-only user and warehouse management

### 5.3 Data Access Layer

The database access layer is centrally managed in `backend/src/db.ts` via a singleton Prisma client.

This layer is responsible for:

- Database connection management
- Query execution
- Transaction boundaries for stock changes and related ledger updates
- Centralized configuration for development logging

The Prisma schema defines the core inventory model graph:

- `User` and `UserRole` with `ADMIN`, `MANAGER`, and `WAREHOUSE`
- `Warehouse`
- `Category`
- `Supplier`
- `Product`
- `Transaction` and `TransactionType`
- `Order`, `OrderItem`, and `OrderStatus`

This schema supports business rules around role-based warehouse assignment, product stock movement, and order lifecycle tracking.

## 6. Business Domain and Core Processes

### 6.1 Authentication and authorization

Authentication uses JWTs signed with `JWT_SECRET` and issued from the backend after successful login or Google verification.

The auth flow includes:

- Credential validation with `bcryptjs`
- Password requirements and byte-length validation
- Optional Google sign-in via Google OAuth ID token verification
- Account creation with warehouse assignment
- Admin-only user creation capabilities

Authorization is enforced in the middleware layer:

- `authenticate` verifies the bearer token and loads the current user from the DB
- `requireRole` restricts routes by role
- `requireWarehouseAssignment` ensures a non-admin account is assigned to a warehouse

This pattern ensures permission changes and deactivation take effect without waiting for JWT expiry.

### 6.2 Inventory and stock management

Products are the nucleus of the inventory domain. Product records include SKU, category, supplier, warehouse, unit measures, stock levels, reorder thresholds, cost, and pricing.

The stock update flow is transactional and carefully validates inventory movement:

- `PUT /api/v1/products/:id/stock`
- Reads the product and current quantity inside a Prisma transaction
- Computes stock delta based on transaction type
- Prevents negative stock
- Writes the updated product quantity
- Creates a matching transaction ledger entry
- Emits a stock alert if the quantity reaches low or out-of-stock thresholds

This design keeps inventory counts and audit logs consistent even under concurrent requests.

### 6.3 Order processing

Orders support two main types:

- `PURCHASE` for supplier-driven inbound movements
- `SALES` for customer or outbound order flows

Order creation validates:

- Required supplier for purchase orders
- Warehouse restrictions for non-admin users
- Product membership within the assigned warehouse

Orders are created with item lines and total amount calculations, while the actual inventory ledger is managed through stock movements and product updates.

### 6.4 Analytics and dashboards

The analytics API aggregates operational KPIs from the database:

- Total product count
- Low-stock and out-of-stock counts
- Active order count
- Inventory value based on quantity × unit cost
- Stock-by-category totals
- Last-30-days transaction trend by inbound/outbound movement
- Low-stock product list for alerts and dashboards

This makes analytical pages easier to maintain while keeping queries close to the business logic domain.

## 7. Real-Time Alerting and WebSocket Architecture

The application includes a websocket layer built on Socket.IO with an optional Redis adapter.

Flow:

1. A product stock change occurs
2. `checkAndEmitAlerts` inspects the resulting quantity and reorder point
3. A `stock:alert` event is emitted to:
   - the `ADMIN` room
   - the relevant warehouse room (`warehouse:<id>`)
4. Frontend clients subscribed through `useStockAlerts` receive the event
5. The UI invalidates product and analytics queries and shows a toast notification

This architecture supports real-time awareness across multiple connected browsers while remaining scoped to the relevant warehouse context.

## 8. Security Model

The system applies security at several layers:

- Transport security is expected via HTTPS in production and ingress configuration
- Express `helmet` enforces strict security headers
- `cors` allows a configured frontend origin
- Rate limiting reduces abuse and brute-force attempts
- JWT-based session verification protects routes
- Role-based permissions restrict administrative functionality
- Warehouse assignment prevents unassigned users from accessing warehouse-scoped data
- Domain validation with Zod enforces payload shape and business constraints
- Google OAuth verification is performed on the backend, not the browser

## 9. Data and Transaction Integrity

The application relies on Prisma transactions for critical stock updates. This is especially important because inventory counts and transaction history must remain consistent with one another.

Key integrity principles:

- Inventory updates are atomic within a transaction
- Transaction ledger entries are created alongside stock adjustments
- Negative stock conditions are explicitly blocked
- Product warehouse constraints are enforced at read and write time
- Role and warehouse checks are performed both in middleware and route-level business logic

## 10. Operational Notes

### Local setup

Use Docker Compose to stand up PostgreSQL and Redis, then run the backend and frontend separately.

### Database migrations

The backend uses Prisma migrations for schema evolution. The project includes migration files under `backend/prisma/migrations` and a `seed.ts` script to load sample records.

### Health and observability

The backend exposes a `/health` endpoint and logs HTTP requests through `morgan`, along with app-level logs from the logger middleware.

### Production deployment patterns

The Kubernetes manifests in `k8s/deployment.yaml` are designed for:

- stateless backend and frontend replicas
- secret-based configuration for database, Redis, and JWT settings
- ingress-based routing with TLS termination
- WebSocket compatibility via nginx upgrade headers
- CPU-based autoscaling for the API tier

## 11. Design Summary

AgriInventory uses a classic three-tier application shape:

- Presentation: React client with role-aware pages
- Application: Express API with domain routes and policy enforcement
- Persistence: PostgreSQL + Prisma with transactional inventory logic

The design is optimized for:

- warehouse operations
- clear role boundaries
- inventory integrity
- low-latency stock alerts
- straightforward deployment in Docker and Kubernetes

This gives the project good maintainability for a small-to-medium operational inventory system while leaving room for later growth into advanced procurement, audit, and reporting features.
