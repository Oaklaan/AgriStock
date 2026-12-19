# AgriInventory

AgriInventory is a role-based inventory and stock management platform for agricultural hardware businesses. It gives administrators, managers, and warehouse teams one shared system for tracking products, stock movements, purchases, sales, suppliers, warehouses, and low-stock conditions.

<img src="publics/AgriStock-Poster.svg" alt="AgriStock poster" width="100%" />

## Why AgriInventory

Agricultural hardware operations often manage fertilizers, irrigation equipment, seeds, tools, spare parts, and machinery through disconnected registers, spreadsheets, and informal communication. This creates avoidable problems:

- Stock levels differ between teams and locations.
- Items become unavailable without early warning.
- Purchase and sales records do not match warehouse balances.
- Stock adjustments are difficult to trace.
- Managers lack a clear view of open orders and inventory value.
- Sensitive operational actions are available to users without the right role.

AgriInventory addresses these problems by recording inventory centrally, applying role and warehouse access rules, updating stock through controlled transactions, and presenting operational information through role-specific dashboards.

## What the Software Offers

### Role-based workspaces

The application provides a dedicated experience for each user role:

| Role | Available capabilities |
|---|---|
| Admin | Full operational visibility, user and warehouse access management, product and inventory control, order management, and analytics |
| Manager | Warehouse-scoped product management, stock operations, order review and completion, transaction visibility, and operational dashboards |
| Warehouse | Access to the assigned warehouse, inventory records, stock movements, orders, reorder alerts, and recent activity |

The system rechecks the user's current role and warehouse assignment on the backend. A change or account deactivation takes effect immediately rather than relying only on the original login token.

### Product and inventory management

- Create and archive agricultural hardware products.
- Store SKU, name, description, unit of measure, supplier, category, warehouse, and image information.
- Track quantity on hand with cost and selling price.
- Configure reorder point and reorder quantity for each product.
- Record opening stock when a product is created.
- Search and filter products by name, SKU, category, supplier, and warehouse.
- Identify low-stock and out-of-stock items.
- Restrict warehouse users and managers to their assigned location.
- Prevent manual stock movements that would produce a negative balance.

### Complete stock movement ledger

Every significant stock change is recorded as a transaction with:

- Product
- Movement type
- Quantity
- Quantity before and after
- Performing user
- Timestamp
- Optional notes
- Related order, when applicable

Supported movement types include:

- **Inbound:** Stock received through purchases or stock receipts
- **Outbound:** Stock dispatched through sales
- **Adjustment:** A physical count or corrected stock balance
- **Return:** Stock returned to inventory
- **Damaged:** Stock written off as damaged

Users can filter the ledger by movement type and paginated transaction history.

### Purchase and sales order management

- Create purchase and sales orders with multiple products.
- Select a supplier for purchase orders.
- Pre-fill purchase and sales prices from product records.
- Add expected delivery dates and order notes.
- Record a JPEG, PNG, or WebP payment proof for purchase orders.
- View payment proof without exposing the stored server file path.
- Filter orders by type and status.
- View order items, supplier, creator, status, amount, and dates.
- Complete purchase or sales orders through serialized database transactions.

When a purchase is completed, the software adds stock and creates inbound transactions. When a sale is completed, it reduces stock and creates outbound transactions. Insufficient stock, cancelled orders, repeated completion, warehouse mismatches, and concurrent changes are rejected or reported safely.

### Real-time low-stock alerts

The application compares quantity on hand with the configured reorder point after stock or order changes.

- Items at or below the reorder point generate low-stock alerts.
- Items at zero or below generate out-of-stock alerts.
- Admins receive alerts across the system.
- Managers and warehouse staff receive alerts for their assigned warehouse.
- The sidebar and inventory experience show stock attention counts.
- Recent stock operations refresh affected inventory views.

### Operational dashboards and analytics

Role-specific dashboards provide a clear operational summary:

- Total active products
- Low-stock count
- Out-of-stock count
- Open orders
- Estimated inventory value
- Stock grouped by category
- Inbound and outbound trends over the last 30 days
- Products that need reordering
- Recent orders for managers
- Recent stock activity for warehouse users

The admin dashboard also includes inventory charts and category summaries.

### Authentication and account administration

- Email and password sign-in
- Account registration with warehouse assignment
- Optional Google Identity sign-in for verified accounts
- Password hashing and JWT authentication
- Authentication endpoint rate limiting
- Admin-only account creation
- Admin, manager, and warehouse roles
- Active or inactive account status
- Warehouse assignment for operational users
- Protected API routes and 401/403 responses

Inactive accounts are not allowed to authenticate or continue using protected routes.

### Secure and reliable inventory operations

AgriInventory uses transactional database operations and application validation to keep stock and records consistent:

- Prisma and PostgreSQL provide persistent domain data.
- Serializable stock operations prevent conflicting quantity updates.
- Order completion updates stock and records transactions together.
- Product stock cannot fall below zero through supported stock movements.
- API input is validated with Zod.
- HTTP security headers, CORS configuration, compressed responses, rate limiting, and centralized error handling protect the service.
- Uploaded purchase payment proofs are limited, validated, and stored separately from database records.

## Typical User Workflows

### Administrator

1. Review inventory and order status from the dashboard.
2. Create or archive products.
3. Assign products, suppliers, categories, and warehouses.
4. Create admin, manager, or warehouse accounts.
5. Review stock movements and operational alerts.
6. Create, inspect, and complete purchase or sales orders.

### Manager

1. Review warehouse inventory and open orders.
2. Receive or dispatch stock.
3. Adjust stock after a physical count.
4. Identify products that require reorder.
5. Create purchase or sales orders for the assigned warehouse.
6. Complete valid orders and verify the resulting stock ledger.

### Warehouse user

1. View products and balances in the assigned warehouse.
2. Record inbound, outbound, return, damaged, or adjustment movements.
3. Confirm stock availability before dispatch.
4. Review recent stock activity.
5. Monitor low-stock and out-of-stock alerts.

## System overview

```mermaid
flowchart LR
    subgraph Laptop["Laptop / desktop browser"]
        Worker["Service worker<br/>app shell cache"]
        UIA["React UI"]
        StoreA[("TanStack field store")]
        LocalA[("Local storage")]
    end

    subgraph Server["Node server"]
        WS["WebSocket / Socket.IO"]
        API["Express REST API"]
        Services["Auth, inventory, order<br/>analytics and alert services"]
        Data[("PostgreSQL<br/>Prisma")]
        Cache[("Redis")]
    end

    subgraph Tablet["Tablet / mobile browser"]
        UIB["React UI"]
        StoreB[("TanStack field store")]
        LocalB[("Local storage")]
    end

    UIA <--> StoreA
    StoreA <--> LocalA
    Worker --> UIA

    StoreA -->|"REST /ack /presence"| API
    API -->|"REST response"| StoreA
    StoreA -->|"stock:alert"| WS
    WS -->|"WebSocket events"| StoreA

    UIB <--> StoreB
    StoreB <--> LocalB
    StoreB -->|"REST /ack /presence"| API
    API -->|"REST response"| StoreB
    WS -->|"hello / ops / ack"| StoreB

    API --> Services
    WS <--> Services
    Services --> Data
    Services <--> Cache

    classDef browser fill:#ffffff,stroke:#8a63dd,stroke-width:1px,color:#202020;
    classDef server fill:#ffffff,stroke:#6c63d8,stroke-width:1px,color:#202020;
    classDef data fill:#ffffff,stroke:#8a63dd,stroke-width:1px,color:#202020;
    class Laptop,Tablet browser;
    class Server,API,Services,WS server;
    class Worker,UIA,UIB,StoreA,StoreB,LocalA,LocalB,Data,Cache data;
```

### Frontend

- React 18
- TypeScript
- Vite
- Tailwind CSS
- TanStack Query
- React Router
- React Hook Form
- Recharts
- Socket.IO client
- Zustand

The interface includes responsive dashboards, inventory tables, order forms, transaction history, account management, loading states, notifications, and role-aware navigation.

### Backend

- Node.js
- Express
- TypeScript
- Prisma
- PostgreSQL
- JWT
- Zod
- Socket.IO
- Redis adapter support
- Docker and Docker Compose

The API exposes versioned endpoints for authentication, users, products, transactions, orders, and analytics.

### Deployment

The repository includes:

- Backend and frontend Dockerfiles
- PostgreSQL and Redis Docker Compose services
- Kubernetes deployment configuration
- GitHub Actions for testing and container image builds
- Optional Google Identity configuration
- Environment-based database, Redis, JWT, CORS, and API settings

## Getting Started

Prerequisites:

- Node.js 20 or later
- Docker Desktop or Docker Compose
- Git

```bash
docker compose up -d

cd backend
npm ci
cp .env.example .env
npx prisma generate
npm run db:migrate -- --name init
npm run seed
npm run dev
```

In a separate terminal:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

The backend runs at `http://localhost:4000`, and the frontend runs at `http://localhost:5173`.

## Documentation

- [Architecture](ARCHITECTURE.md)
- [Contributing](CONTRIBUTING.md)
