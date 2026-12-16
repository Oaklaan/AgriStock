# AgriInventory Architecture

## Document Overview

This document describes the implemented architecture of AgriInventory: a full-stack application for managing agricultural hardware inventory across warehouses.

### Contents

1. [System Summary](#1-system-summary)
2. [Architecture at a Glance](#2-architecture-at-a-glance)
3. [Repository Structure](#3-repository-structure)
4. [Runtime Components](#4-runtime-components)
5. [Domain Model](#5-domain-model)
6. [Request and Data Flows](#6-request-and-data-flows)
7. [Authentication and Authorization](#7-authentication-and-authorization)
8. [Real-Time Architecture](#8-real-time-architecture)
9. [Infrastructure and Deployment](#9-infrastructure-and-deployment)
10. [Security and Reliability](#10-security-and-reliability)
11. [Testing and Operations](#11-testing-and-operations)
12. [Known Boundaries and Evolution](#12-known-boundaries-and-evolution)

## 1. System Summary

AgriInventory separates presentation, application logic, persistence, and real-time notification responsibilities:

| Concern | Implementation |
|---|---|
| Web application | React 18, TypeScript, Vite |
| Application API | Node.js, Express, TypeScript |
| Database | PostgreSQL accessed through Prisma |
| Real-time messaging | Socket.IO with an optional Redis adapter |
| Local infrastructure | Docker Compose |
| Deployment template | Kubernetes deployments, services, ingress, and HPA |

The application supports:

- Admin, manager, and warehouse-user roles
- Warehouse-scoped inventory access
- Product categories and suppliers
- Purchase and sales orders
- Stock movement history
- Low-stock and out-of-stock notifications
- JWT and optional Google sign-in
- Operational analytics

## 2. Architecture at a Glance

```text
Browser
  |
  | HTTPS / REST (Axios)
  | WebSocket or polling (Socket.IO)
  v
Frontend (React + Vite)
  |
  | /api/v1/*
  v
Express API
  |
  +--> Middleware: authentication, authorization, validation, logging
  |
  +--> Domain routes: auth, users, products, transactions, orders, analytics
  |
  +--> Prisma client
  |      |
  |      v
  |     PostgreSQL
  |
  +--> Socket.IO
         |
         +--> Redis adapter (optional in production/multi-pod environments)
```

### Frontend responsibilities

The frontend owns presentation and user interactions. It does not contain the authoritative inventory or authorization rules.

- React Router controls page navigation and route guards.
- Zustand stores authentication state in browser storage.
- TanStack Query caches API responses and refreshes data after mutations or alerts.
- Axios adds the bearer token to API requests and redirects on a 401 response.
- Socket.IO listens for stock alerts and invalidates affected query caches.
- Recharts renders analytics, and Tailwind CSS provides styling.

### Backend responsibilities

The backend is the authoritative application layer.

- Express routes expose versioned REST endpoints under `/api/v1`.
- Middleware validates authentication and role or warehouse permissions.
- Zod validates mutation payloads and domain constraints.
- Prisma performs database reads and writes.
- Serializable Prisma transactions protect stock adjustments.
- Socket.IO distributes stock alerts to authorized rooms.

## 3. Repository Structure

```text
agri-inventory/
├── backend/
│   ├── src/
│   │   ├── app.ts             Express middleware and route registration
│   │   ├── server.ts          HTTP server and Socket.IO startup
│   │   ├── db.ts              Shared Prisma client
│   │   ├── middleware/        Authentication, logging, and error handling
│   │   ├── routes/            REST resource modules
│   │   ├── socket/            Socket.IO server and stock alert delivery
│   │   └── __tests__/         API tests
│   └── prisma/
│       ├── schema.prisma      Database model and enums
│       ├── seed.ts            Development seed data
│       └── migrations/        Versioned schema migrations
├── frontend/
│   └── src/
│       ├── components/        Layout and reusable UI
│       ├── hooks/             Data and real-time hooks
│       ├── pages/             Routed application screens
│       ├── services/          Axios API client
│       ├── store/             Zustand authentication state
│       ├── types/             Shared TypeScript types
│       └── utils/             Frontend utilities
├── k8s/
│   └── deployment.yaml        Kubernetes workload template
├── docker-compose.yml         Local PostgreSQL and Redis services
├── ARCHITECTURE.md            This document
└── README.md                  Setup and operating guide
```

## 4. Runtime Components

### 4.1 Frontend application

The frontend is a Vite single-page application built with React and TypeScript.

| Area | Implementation |
|---|---|
| Routing | React Router |
| Server state | TanStack Query |
| Authentication state | Zustand persisted in local storage |
| HTTP client | Axios |
| Real-time client | Socket.IO client |
| Styling | Tailwind CSS |
| Charts | Recharts |
| PWA | Vite PWA plugin |

Primary routes are:

| Route | Purpose |
|---|---|
| `/login` | Authentication and optional registration |
| `/dashboard` | Role-aware operational summary |
| `/inventory` | Product and stock management |
| `/transactions` | Stock movement ledger |
| `/orders` | Purchase and sales orders |
| `/users` | User administration; restricted to admins |

In development, Vite proxies `/api` and `/socket.io` to `http://localhost:4000`. In production builds, API and Socket.IO origins default to the current origin unless `VITE_API_URL` is configured.

### 4.2 Express API

`backend/src/server.ts` creates an HTTP server from the Express app and attaches Socket.IO.

The Express app in `backend/src/app.ts` applies:

- Helmet security headers
- CORS configured with `CLIENT_URL`
- JSON and URL-encoded request parsing
- Gzip/deflate response compression
- Morgan HTTP logging
- An in-memory rate limiter for `/api`
- A `/health` readiness/liveness endpoint
- Domain route modules
- JSON 404 and centralized error responses

The API route groups are:

| Route prefix | Responsibility |
|---|---|
| `/api/v1/auth` | Login, registration, Google sign-in, providers, and current user |
| `/api/v1/users` | User and warehouse administration |
| `/api/v1/products` | Product CRUD and stock adjustments |
| `/api/v1/transactions` | Stock movement ledger |
| `/api/v1/orders` | Purchase and sales order records and completion |
| `/api/v1/analytics` | Dashboard, trends, categories, and low-stock data |

### 4.3 Prisma and PostgreSQL

`backend/src/db.ts` creates and exports one shared Prisma client instance.

PostgreSQL is the system of record. Prisma migrations define the deployed schema, while `backend/prisma/seed.ts` provides initial development data.

Database identifiers use UUIDs. Decimal values model quantities and monetary amounts to avoid floating-point precision loss.

### 4.4 Redis and Socket.IO

Redis is optional for a single backend process but is important when multiple API replicas receive requests.

The Socket.IO server:

- Accepts JWTs in `socket.handshake.auth.token`.
- Reloads current user status and permissions from PostgreSQL.
- Places admins in the `ADMIN` room.
- Places warehouse users in `warehouse:<warehouseId>`.
- Uses the Redis adapter when `REDIS_URL` is available.
- Continues in single-node mode if Redis cannot be reached.

The client reconnects indefinitely. On reconnect, it invalidates product and low-stock caches to recover missed state.

## 5. Domain Model

### 5.1 Core entities

```text
User ----> Warehouse
  |
  +------> Transaction
  |
  +------> Order

Warehouse ----> Product
Category -----> Product
Supplier -----> Product
                 |
                 +--> Transaction
                 |
                 +--> OrderItem --> Order
```

| Entity | Purpose |
|---|---|
| `User` | Authenticated account, role, and optional warehouse assignment |
| `Warehouse` | Operational location and product scope |
| `Category` | Product classification |
| `Supplier` | Source of purchase products |
| `Product` | SKU, quantity, reorder settings, cost, price, and warehouse membership |
| `Transaction` | Immutable stock movement audit record |
| `Order` | Purchase or sales order header, including an optional payment-proof storage key |
| `OrderItem` | Product, quantity, and unit price on an order |

### 5.2 Roles and permissions

| Role | Scope |
|---|---|
| `ADMIN` | Cross-warehouse access and administrative operations |
| `MANAGER` | Assigned warehouse operations and product/order management |
| `WAREHOUSE` | Assigned warehouse stock operations and read access |

Role names are stored in the `UserRole` Prisma enum. Admin routes are additionally protected by route middleware; warehouse and manager access is also restricted by warehouse membership in route queries.

### 5.3 Inventory movements

The `TransactionType` enum defines:

- `INBOUND` — stock received
- `OUTBOUND` — stock dispatched
- `ADJUSTMENT` — count correction
- `RETURN` — customer or warehouse return
- `DAMAGED` — stock written off

Each successful movement creates a `Transaction` that records quantity, stock before and after, performer, optional order, and notes.

## 6. Request and Data Flows

### 6.1 Authenticated API request

```text
Browser
  --> Axios adds Authorization: Bearer <JWT>
  --> Express CORS/rate-limit/security middleware
  --> authenticate loads current user from PostgreSQL
  --> route role and warehouse guards
  --> Zod input validation
  --> Prisma operation
  --> JSON response
```

Authorization does not rely only on JWT claims. The middleware reloads the user record for every protected request so role changes and account deactivation take effect immediately.

### 6.2 Product stock adjustment

```text
PUT /api/v1/products/:id/stock
  --> authenticate and warehouse guard
  --> Zod movement validation
  --> serializable Prisma transaction
      --> load product within warehouse scope
      --> calculate quantity after movement
      --> reject negative or ineffective adjustments
      --> update product quantity
      --> insert transaction ledger row
  --> stock alert evaluation
  --> Socket.IO room broadcast
  --> JSON response
```

This transaction prevents stock counts and ledger entries from becoming inconsistent. `P2034` serialization conflicts become HTTP 409 responses so clients can refresh and retry.

### 6.3 Order creation and completion

The order API validates:

- A supplier is present for purchase orders.
- Every order has at least one item.
- Quantity and unit price satisfy domain constraints.
- Non-admin users add only active products from their assigned warehouse.

An order stores its item lines and calculated `totalAmount`. Creating an order does not change inventory. Completing it through `POST /api/v1/orders/:id/complete` applies each line as an inbound movement for purchases or an outbound movement for sales, writes linked transaction records, and marks the order completed in one serializable database transaction. A sales completion that would make stock negative is rejected without completing the order. Re-completing an order is rejected to prevent duplicate movements.

Purchase-order creation requires a JPEG, PNG, or WebP payment photo up to 5 MB. The private file is stored under `PAYMENT_PROOF_DIR` (default `backend/uploads/payment-proofs`), while PostgreSQL stores only its generated storage key. Sales orders do not accept a payment photo.

When a product is created with a nonzero starting quantity, the product row and a matching opening `INBOUND` transaction are created atomically. Products created with zero starting stock do not receive an opening movement.

### 6.4 Analytics

Analytics queries derive operational values from PostgreSQL:

- Active product and order counts
- Low-stock and out-of-stock counts
- Inventory value as quantity multiplied by unit cost
- Stock quantity grouped by category
- Inbound and outbound quantity for the last 30 days
- A bounded low-stock product list

Non-admin analytics queries include the user's warehouse scope.

## 7. Authentication and Authorization

### 7.1 JWT authentication

Login and Google sign-in issue JWTs signed with `JWT_SECRET`. Protected REST requests use a bearer token, and protected Socket.IO connections use the same token in the connection handshake.

The backend verifies:

- Token signature and expiry
- Presence of the user ID
- Current user existence
- Current active status
- Warehouse assignment for non-admin users

### 7.2 Google sign-in

When configured, Google sign-in is verified by the backend through `google-auth-library`. The browser sends the Google credential to the API; the backend validates it with `GOOGLE_CLIENT_ID` and creates or loads the application user.

### 7.3 Password security

Password accounts use bcrypt password hashes. The current implementation does not issue refresh tokens or maintain server-side login sessions.

### 7.4 Authorization layers

Authorization is enforced by several layers:

1. Frontend route guards improve navigation and hide unavailable pages.
2. Express authentication middleware verifies bearer tokens.
3. Role middleware restricts admin or manager operations.
4. Warehouse middleware requires non-admin accounts to have a warehouse.
5. Route queries and mutations add warehouse predicates for resource isolation.

Frontend checks are UX controls, not security boundaries.

## 8. Real-Time Architecture

### 8.1 Alert flow

```text
Successful stock adjustment
  --> inspect updated quantity and reorderPoint
  --> create OUT_OF_STOCK or LOW_STOCK payload
  --> emit "stock:alert"
      --> to ADMIN room
      --> to warehouse:<warehouseId> room
  --> frontend displays toast
  --> frontend invalidates product and analytics queries
```

Socket rooms provide coarse authorization:

- Admins receive all stock alerts.
- Managers and warehouse users join their assigned warehouse room.
- The Socket.IO server reloads the user and room membership on connection.

The Redis adapter is required to share room broadcasts across separate backend processes or Kubernetes pods.

## 9. Infrastructure and Deployment

### 9.1 Local development

Docker Compose starts infrastructure only:

| Service | Host port | Container port |
|---|---:|---:|
| PostgreSQL | `5433` | `5432` |
| Redis | `6379` | `6379` |

Run the backend and frontend separately:

```bash
cd backend
npm ci
npm run dev

cd frontend
npm ci
npm run dev
```

The backend default address is `http://localhost:4000`; the Vite default address is `http://localhost:5173`.

### 9.2 Configuration

Important environment variables include:

| Variable | Component | Purpose |
|---|---|---|
| `DATABASE_URL` | Backend | PostgreSQL connection string |
| `REDIS_URL` | Backend | Redis and Socket.IO adapter connection |
| `JWT_SECRET` | Backend | JWT signing and verification |
| `CLIENT_URL` | Backend | Allowed CORS and Socket.IO origin |
| `GOOGLE_CLIENT_ID` | Backend | Optional Google credential verification |
| `PAYMENT_PROOF_DIR` | Backend | Directory for private purchase payment photos |
| `PORT` | Backend | HTTP listener port |
| `RATE_LIMIT_*` | Backend | API rate-limit configuration |
| `VITE_API_URL` | Frontend build | Optional API and Socket.IO origin |

Environment files and secrets must not be committed.

### 9.3 Container deployment

Dockerfiles are provided for the frontend and backend. The frontend container uses Nginx to serve the built SPA.

The backend container runs the compiled Node.js entry point:

```text
npm run build --> dist/server.js
npm start --> node dist/server.js
```

### 9.4 Kubernetes template

`k8s/deployment.yaml` contains a deployment reference for:

- Two backend replicas
- Two frontend replicas
- ClusterIP services
- Ingress routing for frontend and API hosts
- TLS configuration through cert-manager
- WebSocket-oriented Nginx ingress annotations
- Backend CPU HPA from 2 to 10 replicas

The image names, domain names, secrets, ingress class, Redis provisioning, PostgreSQL provisioning, and DNS/TLS setup must be supplied for a specific environment. PostgreSQL and Redis are not provisioned by this manifest.

## 10. Security and Reliability

### Security controls

- Helmet adds browser security headers.
- CORS permits only the configured client origin.
- API rate limiting reduces brute-force and abuse risk.
- Passwords are bcrypt hashed.
- JWTs protect REST and WebSocket entry points.
- Backend authorization reloads current user state.
- Zod validates API mutation payloads.
- PostgreSQL warehouse predicates isolate assigned accounts.
- Sensitive configuration is passed through environment variables.
- Docker and Kubernetes examples keep secrets outside source code.

### Reliability controls

- Prisma transactions protect stock and ledger consistency.
- Serializable stock updates detect concurrent writes.
- Socket.IO reconnects and refreshes missed state on connection.
- Redis cross-node delivery supports multiple API replicas.
- PostgreSQL and Redis Compose services include health checks.
- Kubernetes deployments use health probes and rolling updates.
- Backend scaling is bounded by CPU HPA configuration.

### Current limitations

- API rate limiting is process-local; Redis-backed distributed rate limiting is not implemented.
- Socket.IO Redis configuration depends on `REDIS_URL` at runtime.
- Refresh-token revocation and server-side session management are not implemented.
- Ingress annotations and image names are environment placeholders.
- Payment-proof files need durable shared storage and a configured `PAYMENT_PROOF_DIR` when running multiple backend replicas.
- Order stock movements are applied when an authorized user explicitly completes an order, not when it is created.
- The UI route guards do not replace backend authorization.

## 11. Testing and Operations

### Tests

Backend and frontend projects use Vitest:

```bash
cd backend
npm test
npm run build

cd frontend
npm test
npm run build
```

Backend tests cover API behavior. Frontend tests cover utility behavior.

### Database operations

```bash
cd backend
npm run db:migrate -- --name <migration-name>
npm run seed
npx prisma studio
npx prisma migrate reset
```

Apply migrations before starting a new application version against an existing database.

### Health checks

The backend exposes:

```text
GET /health
```

It returns `{ "status": "ok", "ts": "<timestamp>" }`. Kubernetes uses this endpoint for readiness and liveness probes.

### Shutdown behavior

The HTTP server closes on `SIGTERM` before the Node.js process exits, allowing orchestrators to stop replicas gracefully.

## 12. Known Boundaries and Evolution

AgriInventory is a three-tier operational application:

- **Presentation:** React SPA
- **Application:** Express API and domain validation
- **Persistence:** PostgreSQL and Prisma

Future design work may consider:

- Separate purchase and sales warehouse fulfillment rules
- Refresh token rotation and server-side session revocation
- Distributed API rate limiting
- Structured metrics and tracing
- Database and Redis StatefulSet or managed-service provisioning
- CI/CD and environment-specific secret management
- End-to-end and cross-service test coverage

These concerns are not required for the current architecture and should be introduced when deployment and operational scale justify them.
