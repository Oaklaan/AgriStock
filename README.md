# AgriInventory — Full Stack Setup Guide

Agricultural Hardware Inventory Management System  
Stack: React 18 + Vite · Node.js + Express · PostgreSQL · Redis · Socket.io · Docker

---

## Prerequisites

Install these before starting:

| Tool | Version | Download |
|------|---------|---------|
| Node.js | 18+ | https://nodejs.org |
| Docker Desktop | Latest | https://docker.com |
| Git | Any | https://git-scm.com |
| VS Code | Latest | https://code.visualstudio.com |

---

## Step 1 — Clone & open in VS Code

```bash
# Open the project folder in VS Code
code agri-inventory
```

Install recommended VS Code extensions when prompted:
- ESLint
- Prettier
- Prisma
- Docker
- Thunder Client (API testing)

---

## Step 2 — Start infrastructure (PostgreSQL + Redis)

```bash
# From project root — starts DB + Redis in Docker
docker-compose up -d

# Verify containers are running
docker ps
# You should see: agri-postgres, agri-redis
```

---

## Step 3 — Set up the backend

```bash
cd backend
npm install

# Copy env file and fill in values
cp .env.example .env

# Run database migrations (uses this backend's Prisma 5 CLI)
npm run db:migrate -- --name init

# Seed with sample agricultural products
npm run seed

# Start backend dev server (port 4000)
npm run dev
```

Backend is now running at http://localhost:4000  
API docs available at http://localhost:4000/api-docs

---

## Step 4 — Set up the frontend

```bash
# Open a new terminal tab
cd frontend
npm install

# Copy env file
cp .env.example .env

# Start frontend dev server (port 5173)
npm run dev
```

Frontend is now running at http://localhost:5173

---

## Step 5 — Log in

Default admin credentials (seeded):
- Email: `admin@agri.local`
- Password: `Admin@1234`

New users can create an account from the sign-in page. Public registration creates a
Warehouse account assigned to the selected active warehouse; only an administrator
can create Manager or Admin accounts.

### Enable Google sign-in

1. Create a **Web application** OAuth client in Google Cloud Console.
2. Add the frontend origin (for example, `http://localhost:5173`) as an authorized
   JavaScript origin in the Google OAuth client.
3. Set `GOOGLE_CLIENT_ID` in `backend/.env` to that client's ID and restart the API.
   The sign-in page reads this public client ID from the backend; do not add a client
   secret to the frontend.
4. For OAuth test mode, add the Google accounts you want to use as test users in the
   Google consent-screen settings.

Google sign-in verifies the ID token on the backend. First-time Google users must
select an active warehouse and are created with the Warehouse role.

---

## Project Structure

```
agri-inventory/
├── docker-compose.yml          # PostgreSQL + Redis
├── frontend/                   # React 18 + Vite app
│   ├── src/
│   │   ├── components/         # UI components
│   │   │   ├── layout/         # Navbar, Sidebar
│   │   │   ├── inventory/      # Product table, forms
│   │   │   ├── dashboard/      # Charts, KPI cards
│   │   │   └── alerts/         # Stock alert toasts
│   │   ├── hooks/              # useStockAlerts, useProducts
│   │   ├── store/              # Zustand auth + UI store
│   │   ├── services/           # Axios API client
│   │   ├── types/              # TypeScript interfaces
│   │   └── pages/              # Route pages
│   └── vite.config.ts
├── backend/
│   ├── src/
│   │   ├── routes/             # Express route handlers
│   │   ├── services/           # Business logic
│   │   ├── middleware/         # Auth, rate limit, error
│   │   ├── socket/             # Socket.io setup + alerts
│   │   └── server.ts           # Entry point
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema
│   │   └── seed.ts             # Sample data
│   └── .env.example
└── README.md
```

---

## Common Commands

```bash
# View database in browser (Prisma Studio)
cd backend && npx prisma studio

# Reset database completely
cd backend && npx prisma migrate reset

# Build for production
cd frontend && npm run build
cd backend && npm run build

# Run all tests
cd backend && npm test
```

---

## Deployment

See `/deployment/` folder for:
- `Dockerfile` (backend + frontend)
- `k8s/` — Kubernetes manifests
- `github-actions/` — CI/CD pipeline YAML
