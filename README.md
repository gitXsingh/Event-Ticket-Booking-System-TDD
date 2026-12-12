# Event Ticket Booking System

Full-stack event ticket booking and selling platform focused on event discovery, ticket sales,
booking history, cancellation, and administrator event management.

## Features

- Cookie-based JWT registration, login, session restoration, logout, CSRF protection, and USER/ADMIN authorization.
- Public upcoming-event listing, individual event details, pagination, and multi-criteria search.
- Admin event creation, editable event details, deletion with booking-history protection, and atomic seat additions.
- Transactional ticket booking with booking-time price preservation and PostgreSQL-safe concurrency controls.
- Personal booking history and owner-only cancellation with atomic seat restoration.
- Responsive retro ticketing interface with light/dark themes, keyboard focus states, accessible forms,
  loading/error/empty states, and responsive navigation.

## Technology and architecture

- Node.js 20+, TypeScript, Express 5, PostgreSQL 16, Prisma 6, bcrypt, jsonwebtoken, Zod, and Helmet.
- React 19, React Router, Vite, Tailwind CSS v4 integration, custom CSS design tokens, and Playwright configuration.
- Vitest, Supertest, React Testing Library, and Playwright.
- `backend/src` is organized into auth, events, bookings, middleware, database, and shared error/http modules.
- `frontend/src` contains typed API adapters, auth/theme contexts, route guards, layouts, reusable UI primitives,
  and feature pages.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop with the Linux engine running and permission to access its Docker named pipe

## Local setup

From the repository root:

```powershell
npm install
Copy-Item backend/.env.example backend/.env
docker compose up -d postgres
docker compose ps
npm run prisma:generate --workspace backend
npm run db:deploy --workspace backend
```

The Compose service exposes PostgreSQL on `localhost:5432`. Its first initialization creates:

- `event_ticket_dev` for development
- `event_ticket_test` for integration tests

The committed migration is under `backend/prisma/migrations/`. There is no seed script in the repository;
integration tests create their own fixtures. For local development, use `npm run db:migrate --workspace backend`
when creating or applying development migrations.

Do not commit `.env` files. `backend/.env.example` contains the development and test database URLs,
JWT secret placeholder, cookie names, and port. `frontend/.env.example` contains `VITE_API_BASE_URL`.
The backend uses `httpOnly`, `SameSite=Lax`, root-path session cookies; the `Secure` flag is enabled when
`NODE_ENV=production`. The frontend always sends `credentials: include` and obtains CSRF tokens from
`GET /api/csrf`; JWT values are never placed in browser storage.

## Run the applications

Use separate terminals:

```powershell
npm run dev --workspace backend
npm run dev --workspace frontend
```

- Backend: `http://localhost:3000`
- Frontend: `http://localhost:5173`

The backend health check is `GET /api/health` and verifies PostgreSQL connectivity.

## API overview

Authentication:

- `GET /api/csrf`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Events:

- `GET /api/events`
- `GET /api/events/search`
- `GET /api/events/:id`
- `POST /api/events` (ADMIN)
- `PUT /api/events/:id` (ADMIN; event code and seat inventory are immutable here)
- `DELETE /api/events/:id` (ADMIN; rejects existing booking history with `409`)
- `POST /api/events/:id/add-seats` (ADMIN)

Bookings:

- `POST /api/events/:id/book` (authenticated USER or ADMIN)
- `GET /api/bookings/me` (authenticated USER or ADMIN)
- `POST /api/bookings/:id/cancel` (authenticated owner, before event start)

Request and response details are documented in [docs/api-design.md](docs/api-design.md). Business and
database invariants are documented in [specs/business-rules.md](specs/business-rules.md).

## Tests and quality checks

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:integration --workspace backend
npm run build
```

The frontend test suite currently passes 37 tests with 92.68% statement coverage. The backend run has
112 passing non-database tests, while 102 PostgreSQL integration tests are blocked in the current environment:
the Docker API named pipe is inaccessible and `localhost:5432` is unreachable. The full backend run therefore
ended with 13 database-dependent suites failing during setup. These integration tests must be rerun after Docker
and PostgreSQL connectivity are restored; they are not treated as passing.

Playwright is configured in `frontend/playwright.config.ts`, but `frontend/e2e` currently contains only `.gitkeep`.
No Playwright E2E journey has been claimed as passing.

## Screenshots

These screenshots were captured from the running Vite application:

![Ticket Booth home page](docs/screenshots/home.png)

![Ticket Booth login page](docs/screenshots/login.png)

The repository does not yet contain an authenticated-session screenshot of the admin or booking pages.

## My AI Usage

OpenAI Codex was used as the development agent in this private repository. It inspected the repository,
read the project specifications, used the Bee TDD-practices workflow from Incubyte's `ai-plugins` repository,
implemented the vertical slices with test-first RED-GREEN-REFACTOR evidence, ran shell-based quality checks,
reviewed diffs, and pushed dedicated commits. The local Playwright CLI was used to capture the screenshots in
this README. No AI-generated application dependencies, secrets, or fabricated test results were added.

The available workspace did not contain exported AI conversation files or an existing `prompts/` archive.
Conversation histories therefore remain to be exported manually if the assessment requires the complete archive;
none have been fabricated or rewritten here.

## Further documentation

- [Local development](docs/local-development.md)
- [Architecture](docs/architecture.md)
- [Database design](docs/database-design.md)
- [Testing strategy](docs/testing-strategy.md)
- [Technical decisions](docs/technical-decisions.md)
- [Final assessment-readiness audit](specs/requirements-traceability.md#final-assessment-readiness-audit)
