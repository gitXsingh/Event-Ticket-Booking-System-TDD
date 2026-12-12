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

The frontend unit/component suite currently passes 37 tests with 89% statement coverage in the
current coverage configuration. With
Docker Desktop PostgreSQL available, the complete backend suite passes 214 tests across 41 files,
and the Playwright suite passes 10 browser tests across Chromium desktop and Pixel 5 mobile projects.
The browser tests use isolated Prisma fixtures against `event_ticket_test`; they are not mocked API
tests. Run them with `npm run test:e2e --workspace frontend`.

## Screenshots

Captured from the running Vite application using local-only demo accounts (`test1@gmail.com` as a
user and `admin1@gmail.com` as an admin) with the same disposable password. The accounts and sample
events are in the local development database only; they are not seeded into a fresh clone. Prices
are displayed in Indian rupees (INR).

![Ticket Booth home page](docs/screenshots/home.png)

| Page or state                    | Screenshot                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| Registration                     | [register.png](docs/screenshots/register.png)                                       |
| Sign in                          | [login.png](docs/screenshots/login.png)                                             |
| Event discovery                  | [events.png](docs/screenshots/events.png)                                           |
| Search results                   | [search-results.png](docs/screenshots/search-results.png)                           |
| Event details                    | [event-details.png](docs/screenshots/event-details.png)                             |
| Booking form                     | [booking-form.png](docs/screenshots/booking-form.png)                               |
| Booking confirmation             | [booking-confirmation.png](docs/screenshots/booking-confirmation.png)               |
| My tickets                       | [my-tickets.png](docs/screenshots/my-tickets.png)                                   |
| Cancellation confirmation dialog | [booking-cancellation-dialog.png](docs/screenshots/booking-cancellation-dialog.png) |
| Cancelled booking                | [booking-cancelled.png](docs/screenshots/booking-cancelled.png)                     |
| Admin dashboard                  | [admin-dashboard.png](docs/screenshots/admin-dashboard.png)                         |
| Dark theme                       | [events-dark.png](docs/screenshots/events-dark.png)                                 |
| Mobile event discovery           | [events-mobile.png](docs/screenshots/events-mobile.png)                             |

## My AI Usage

### Tools used

- **OpenAI Codex** was used as the primary AI development agent in this repository.
- **Incubyte Bee**, specifically its Bee TDD-practices and clean-code workflow guidance from the
  `incubyte/ai-plugins` repository, was used to structure the development process.
- **Playwright through Codex** was used to exercise the real browser application and capture the
  original documented screenshots.
- **GitHub Copilot in VS Code** was used in a later session to switch displayed prices to INR, prepare
  local-only Indian demo data, capture the expanded screenshot gallery, and update this documentation.
  This session is not part of the archived Codex JSONL history and must be exported separately if the
  assessment requires every AI session.

### How AI was used

Codex inspected the existing repository, specifications, architecture, database design, and API
contracts before making changes. It used test-first RED-GREEN-REFACTOR development for the backend
and frontend slices, including authentication, event management, searching, ticket booking, booking
history, cancellation, and administrator workflows. It helped write unit, integration, component,
and real-browser tests; investigated the Docker/PostgreSQL test environment; reviewed diffs and
security-sensitive behavior; updated development documentation; and ran formatting, linting,
type-checking, tests, coverage, and production builds.

AI output was reviewed against the specifications and actual command results. The database-backed
tests were run against PostgreSQL rather than replaced with an in-memory substitute, and browser
tests used deterministic database fixtures instead of mocked API responses.

### Reflection

Using Codex accelerated repository exploration, repetitive test scaffolding, and cross-layer tracing
between the React frontend, Express API, Prisma schema, and PostgreSQL behavior. The Bee workflow
kept the work focused on small test-first increments and made failures useful during implementation.
The main benefit was faster feedback across the full stack; the main responsibility remained human
review of business rules, security boundaries, concurrency behavior, generated changes, and real test
results. AI suggestions were not accepted as proof of correctness until the relevant checks passed.

The complete recoverable Codex conversation history is archived as original-format JSONL files under
[`prompts/`](prompts/), with an inventory in [`docs/ai-history-inventory.md`](docs/ai-history-inventory.md).
No ChatGPT conversation export is claimed because no assessment-specific ChatGPT transcript was
recoverable locally; any such history must be exported manually.

## Further documentation

- [Local development](docs/local-development.md)
- [Architecture](docs/architecture.md)
- [Database design](docs/database-design.md)
- [Testing strategy](docs/testing-strategy.md)
- [Technical decisions](docs/technical-decisions.md)
- [Final assessment-readiness audit](specs/requirements-traceability.md#final-assessment-readiness-audit)
