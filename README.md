# AgriInventory

AgriInventory is a full-stack agricultural hardware inventory management system for tracking stock, purchases, sales, suppliers, warehouses, users, transactions, and low-stock alerts.

## Technology

- Frontend: React 18, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, Express, TypeScript, Prisma
- Data: PostgreSQL
- Real-time: Redis, Socket.IO
- Local infrastructure: Docker Compose

## Features

- Role-based access for Admin, Manager, and Warehouse users
- Warehouse-scoped inventory and stock movements
- Purchase and sales order management
- Automatic stock and transaction updates when orders are completed
- Opening stock recorded when products are added with an initial quantity
- Transaction history and analytics dashboards
- Low-stock notifications
- JWT and optional Google sign-in
- Docker and Kubernetes deployment support

## Prerequisites

- Node.js 20+
- Docker Desktop
- Git

## Local Setup

### 1. Clone and start infrastructure

```bash
git clone <repository-url>
cd agri-inventory
docker compose up -d
```

This starts PostgreSQL on port `5432` and Redis on port `6379`.

### 2. Configure and start the backend

```bash
cd backend
npm ci
cp .env.example .env
npm run db:migrate -- --name init
npm run seed
npm run dev
```

The API runs at `http://localhost:4000`. Its health endpoint is `http://localhost:4000/health`.

Set `POSTGRES_PASSWORD` in a local `.env` file before starting Docker Compose, and use the same credentials in `backend/.env`. Never commit either environment file.
Purchase-order payment photos are stored under `backend/uploads/payment-proofs` by default; PostgreSQL stores the generated file key. Set `PAYMENT_PROOF_DIR` to a durable shared directory for deployments, especially when running multiple backend replicas.
Run `npm run db:migrate` from `backend` to apply pending database migrations.

### 3. Configure and start the frontend

Open another terminal:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

The frontend runs at `http://localhost:5173`.

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

## Default Login

Seeded accounts:

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@agri.local` | `Admin@1234` |
| Warehouse | `warehouse@agri.local` | `Warehouse@1234` |

## Google Sign-In

Google sign-in is optional. Create a Google OAuth Web client and add `http://localhost:5173` as an authorized JavaScript origin. Set `GOOGLE_CLIENT_ID` in `backend/.env`, then restart the backend.

## Common Commands

```bash
# Backend tests
cd backend
npm test
npm run build

# Frontend tests and build
cd frontend
npm test
npm run build

# Database tools
cd backend
npx prisma studio
npx prisma migrate reset

# Stop local infrastructure
cd ..
docker compose down
```

## Project Structure

```text
agri-inventory/
├── backend/          Express API, Prisma, tests
├── frontend/         React/Vite application
├── k8s/              Kubernetes deployment manifests
├── docker-compose.yml PostgreSQL and Redis services
└── ARCHITECTURE.md   Detailed system documentation
```

## Deployment

Dockerfiles are included for both applications. Kubernetes manifests are available under `k8s/`; the deployment job in the GitHub Actions workflow remains commented until production infrastructure is ready.

Keep `.env` and secrets out of Git. Use environment-specific secrets for databases, JWT signing, OAuth, Docker registries, and Kubernetes in deployed environments.
