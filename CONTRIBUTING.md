# Contributing to AgriStock

Thank you for your interest in improving AgriInventory. Contributions of code, tests, documentation, bug reports, and feature proposals are welcome.

Please keep contributions focused, reproducible, and consistent with the existing architecture.

## Code of Conduct

Be respectful and constructive. Assume good intent, give actionable feedback, and avoid publishing sensitive information such as credentials, personal data, or private customer information.

## Before You Start

Before working on a change:

- Read [README.md](README.md) and [ARCHITECTURE.md](ARCHITECTURE.md).
- Search open issues and pull requests to avoid duplicate work.
- Open an issue for a new feature or significant behavioral change before substantial implementation.
- Confirm that bug reports include reproducible steps and relevant environment details.

For a small documentation or test-only correction, you may submit a pull request directly.

## Development Environment

### Prerequisites

- Node.js 20 or later
- Docker Desktop or Docker Compose
- Git

### Start the services

From the repository root:

```bash
docker compose up -d
```

Create environment files from the provided examples:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

On Windows PowerShell, use `Copy-Item` instead of `cp`.

Configure secure local values for database credentials and `JWT_SECRET`. Never commit an environment file or secret.

### Run the backend

```bash
cd backend
npm ci
npx prisma generate
npm run db:migrate -- --name init
npm run seed
npm run dev
```

The backend is available at `http://localhost:4000` by default.

### Run the frontend

In a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

The frontend is available at `http://localhost:5173` by default.

## Working on a Change

1. Update your local `main` branch and create a topic branch.
2. Keep the change focused on one issue or feature.
3. Follow the existing TypeScript, React, Express, and Prisma patterns.
4. Add or update automated tests.
5. Update relevant documentation.
6. Run the checks described below.
7. Open a pull request with a clear summary and verification details.

Example branch names:

```text
fix/order-completion-stock
feature/warehouse-filter
docs/api-setup
test/transaction-routes
```

## Project Conventions

### TypeScript

- Enable and preserve strict TypeScript checks.
- Use explicit types for public function inputs and outputs where inference is unclear.
- Prefer existing types and helpers over duplicating domain models.
- Do not use `any` unless an external boundary requires it and the reason is documented.
- Use `async`/`await` consistently for asynchronous operations.
- Add or update migrations for schema changes rather than modifying an existing applied migration.

### Backend

The backend is an Express and Prisma application in `backend/src`.

- Keep route handlers focused on HTTP concerns.
- Apply authentication, authorization, and input validation before domain operations.
- Preserve warehouse and role boundaries.
- Keep stock adjustments and transaction writes atomic and consistent.
- Return errors through the central error-handling layer.
- Use parameterized and Prisma-supported queries; never build SQL from unchecked input.
- Keep API response changes backward-compatible or document the migration clearly.

### Frontend

The frontend is a React, TypeScript, and Vite application in `frontend/src`.

- Reuse existing components, hooks, API services, and TanStack Query patterns.
- Keep server state in TanStack Query rather than duplicating it in local state.
- Keep access rules and sensitive actions consistent with backend authorization.
- Handle loading, empty, error, and permission states.
- Use existing accessibility patterns, semantic elements, labels, and keyboard navigation.
- Preserve responsive behavior across supported screen sizes.

## Database Changes

For Prisma schema or migration changes:

1. Update `backend/prisma/schema.prisma`.
2. Generate a migration:

   ```bash
   cd backend
   npm run db:migrate -- --name descriptive_migration_name
   ```

3. Verify migrations from a clean database.
4. Include seed or test fixture updates when required.
5. Consider backward compatibility, indexes, constraints, and deployment order.
6. Do not commit manually modified generated Prisma state as a substitute for a migration.

## Tests

Backend tests use Vitest. Frontend tests and TypeScript checks use Vitest and the Vite toolchain.

Run focused tests while developing:

```bash
# Backend
cd backend
npm test

# Frontend
cd frontend
npm test
npm run build
npx tsc --noEmit
```

Run both sides before submitting a pull request when a change crosses the API contract:

```bash
cd backend
npm ci
npx prisma generate
npm test
npm run build

cd ../frontend
npm ci
npm test
npm run build
npx tsc --noEmit
```

Tests should cover behavior, not implementation details. Include a regression test for a bug fix and a success/error case for a new validation rule or API branch when practical.

## Pull Requests

Use a descriptive title and include:

- A summary of the change
- The issue or motivation being addressed
- User-visible behavior changes
- API or database changes
- Test commands and results
- Screenshots or recordings for UI changes
- Known limitations or follow-up work

Keep pull requests small enough to review. Break unrelated changes into separate pull requests.

### Pull request checklist

- [ ] The change is limited to one concern.
- [ ] Existing behavior outside the change remains intact.
- [ ] New and changed behavior has automated test coverage.
- [ ] Backend and frontend builds pass for affected areas.
- [ ] Prisma migrations are present and tested when required.
- [ ] Environment values and secrets are not committed.
- [ ] API changes preserve authorization and warehouse scoping.
- [ ] UI changes include loading, empty, error, and keyboard-accessibility states.
- [ ] Documentation is updated when setup or behavior changes.
- [ ] The PR description explains how to test the change.

## Reporting Bugs

Include:

- A clear description of the unexpected behavior
- Expected behavior
- Exact reproduction steps
- Relevant logs or screenshots
- Environment details, including Node.js, OS, Docker, and browser versions
- Any recent related configuration or schema changes

Remove credentials and personal data from logs and screenshots.

## Proposing Features

Open an issue describing:

- The problem or workflow that needs improvement
- The proposed behavior
- Affected roles and permissions
- API, database, UI, or deployment implications
- Compatibility or migration concerns
- Acceptance criteria

Large or cross-cutting proposals should include an implementation outline and be agreed on before substantial code is written.

## Commit Messages

Use clear, imperative commit subjects. Conventional Commit-style prefixes are preferred:

```text
feat: add warehouse inventory filter
fix: prevent duplicate stock transaction
docs: correct local setup instructions
test: cover order validation
refactor: simplify dashboard query
chore: update backend dependencies
```

Keep each commit logically focused and avoid committing generated or secret files.

## Review Process

Reviewers should verify:

- The request matches the issue or stated acceptance criteria.
- Authorization and data-scope rules are preserved.
- Database operations are correct and migrations are safe.
- Tests cover meaningful success and failure behavior.
- The implementation follows repository conventions.
- Documentation and configuration updates are complete.
- The change is easy to maintain and does not introduce unrelated work.

Please respond to review feedback politely and make requested changes in the same pull request whenever possible.
