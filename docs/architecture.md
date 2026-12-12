# System Architecture

## 1. Architectural Style & Rationale

Following Bee's `architecture-patterns` YAGNI guidance, the project uses a **Modular Layered Monolith (MVC + Service + Repository)**:

- **Why not Microservices or full Onion/Hexagonal:** A single PostgreSQL database and REST API serve one web SPA; introducing repository-interface factories or multi-service boundaries would add boilerplate without changing deployment or domain boundaries.
- **Why strict layering:** Separating `routes -> middleware -> controllers -> services -> repositories -> prisma` keeps HTTP transport concerns, validation, business invariants, and transactional SQL/Prisma queries cleanly isolated and independently testable.

```mermaid
flowchart TD
  SPA["React + Tailwind SPA"] -->|"HTTPS / JSON + HttpOnly JWT cookie + CSRF header"| Routes["Express Routes"]
  Routes --> ValMW["Validation Middleware (Zod)"]
  Routes --> AuthMW["Auth & RBAC Middleware"]
  ValMW --> Ctrl["Controllers (HTTP req/res)"]
  AuthMW --> Ctrl
  Ctrl --> Svc["Services (Business Rules & Transactions)"]
  Svc --> Repo["Repositories (Prisma & Locked SQL)"]
  Repo --> DB["PostgreSQL"]
  Routes -.->|"next(err)"| ErrMW["Centralized Error Middleware"]
```

### Dependency Direction Rules
1. **Routes** bind middleware and controller handlers; zero business logic.
2. **Controllers** extract validated inputs and authenticated `req.user`, invoke **Services**, and serialize HTTP responses. Never access `prisma` or repositories directly.
3. **Services** enforce business rules (`BR-*`), orchestrate transactions, and throw typed domain errors (`AppError` subclasses). Never read `req` or `res`.
4. **Repositories** encapsulate Prisma queries and raw row-locking SQL (`SELECT ... FOR UPDATE`). Never contain HTTP status codes.
5. **Centralized Error Middleware** maps `AppError`, validation errors, JWT errors, and Prisma error codes (`P2002`, `P2003`, `P2025`) to consistent JSON error responses.

---

## 2. Proposed Backend Module Structure

```text
backend/
├── prisma/
│   ├── schema.prisma                # User, Event, Booking models + enums + indexes
│   ├── migrations/                  # Prisma migrations + custom SQL CHECK constraints
│   └── seed.ts                      # Optional dev/admin bootstrap seed (explicitly invoked)
├── src/
│   ├── config/
│   │   ├── env.ts                   # Fail-fast env validation (DATABASE_URL, JWT_SECRET, PORT)
│   │   └── prisma.ts                # Shared PrismaClient singleton + graceful disconnect
│   ├── errors/
│   │   └── app-error.ts             # AppError, BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError
│   ├── middleware/
│   │   ├── authenticate.ts          # Verifies HttpOnly-cookie JWT, attaches req.user { id, email, role }
│   │   ├── authorize.ts             # authorize(...roles) RBAC guard (403 on mismatch)
│   │   ├── validate.ts              # Zod schema validator for body / query / params
│   │   └── error-handler.ts         # Centralized error translator + 404 handler
│   ├── utils/
│   │   ├── password.ts              # bcrypt hash & compare helpers
│   │   └── jwt.ts                   # signToken & verifyToken (HS256)
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts       # /api/auth/register, /api/auth/login
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.validation.ts
│   │   │   └── user.repository.ts
│   │   ├── events/
│   │   │   ├── event.routes.ts      # /api/events, /search, /:id, /:id/add-seats
│   │   │   ├── event.controller.ts
│   │   │   ├── event.service.ts
│   │   │   ├── event.validation.ts
│   │   │   └── event.repository.ts
│   │   └── bookings/
│   │       ├── booking.routes.ts    # /api/events/:id/book, /api/bookings/me, /api/bookings/:id/cancel
│   │       ├── booking.controller.ts
│   │       ├── booking.service.ts
│   │       ├── booking.validation.ts
│   │       └── booking.repository.ts
│   ├── app.ts                       # Express app factory (testable via Supertest without listening)
│   └── server.ts                    # HTTP server bootstrap & graceful shutdown
└── tests/
    ├── unit/                        # Pure service, validation, and utility unit tests
    ├── integration/                 # Supertest + real PostgreSQL API, DB, auth, concurrency tests
    └── helpers/                     # Test DB reset/truncate, auth token factory, seed fixtures
```

---

## 3. Proposed Frontend Page & Component Structure

```text
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts                # Fetch wrapper: base URL, JSON parsing, cookie/CSRF headers, typed ApiError
│   │   ├── auth.api.ts              # register(), login()
│   │   ├── events.api.ts            # listUpcoming(), searchEvents(), create/update/delete/addSeats()
│   │   └── bookings.api.ts          # bookTickets(), getMyBookings(), cancelBooking()
│   ├── context/
│   │   └── AuthContext.tsx          # Authenticated user state, role helpers (isAdmin), login/logout
│   ├── types/
│   │   └── domain.ts                # Shared TS interfaces (User, Event, Booking, EventCategory, ApiError)
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppShell.tsx         # Semantic header/nav/main/footer container
│   │   │   ├── Navbar.tsx           # Role-aware navigation (Events, My Bookings, Admin, Auth links)
│   │   │   └── ProtectedRoute.tsx   # Auth guard & Admin role route guard
│   │   ├── common/
│   │   │   ├── StatusBadge.tsx      # Accessible icon + label + color badges (Confirmed, Cancelled, Sold Out)
│   │   │   ├── ErrorBanner.tsx      # Inline ARIA alert banner for API errors
│   │   │   └── LoadingSpinner.tsx
│   │   ├── events/
│   │   │   ├── EventCard.tsx        # Event summary card + availability & past/sold-out indicators
│   │   │   ├── EventSearchBar.tsx   # Filters: name, venue, category, date range, price range
│   │   │   └── BookingConfirmCard.tsx
│   │   ├── bookings/
│   │   │   └── BookingRow.tsx       # Booking summary + conditional Cancel button & confirmation
│   │   └── admin/
│   │       ├── EventFormModal.tsx   # Create / Edit event form with validation & error mapping
│   │       └── AddSeatsModal.tsx    # Add positive integer seats form
│   ├── pages/
│   │   ├── RegisterPage.tsx         # /register
│   │   ├── LoginPage.tsx            # /login
│   │   ├── EventsDashboardPage.tsx  # / (Upcoming events + search/filter integration)
│   │   ├── EventBookingPage.tsx     # /events/:id/book (Quantity selection, disabled state, confirmation)
│   │   ├── MyBookingsPage.tsx       # /bookings (User booking history & cancellation)
│   │   └── AdminDashboardPage.tsx   # /admin (Admin event CRUD & add seats)
│   ├── App.tsx                      # React Router route table
│   └── main.tsx
├── tests/
│   └── components/                  # React Testing Library + Vitest component tests
└── e2e/                             # Playwright end-to-end user journey specs
```

### Route Map Consistency
- `/` — Upcoming Events Dashboard + integrated Event Search & Filter (`EventsDashboardPage`, public)
- `/events/:id/book` — Event Booking Interface (`EventBookingPage`, public preview / auth required to submit or redirects to `/login`)
- `/register` — Registration (`RegisterPage`, public)
- `/login` — Login (`LoginPage`, public)
- `/bookings` — My Bookings (`MyBookingsPage`, `ProtectedRoute` for authenticated users)
- `/admin` — Admin Dashboard (`AdminDashboardPage`, `ProtectedRoute` requiring `ADMIN`)

---

## 4. Transactional & Security Boundaries

- **Express `app.ts` factory separation:** Exporting `createApp()` separately from `server.ts` allows `Supertest` integration tests to exercise the full middleware/controller/service/DB stack without port conflicts.
- **Route ordering in `event.routes.ts`:** `GET /api/events/search` MUST be registered **before** any parameterized `/api/events/:id` route so `"search"` is never matched as an `:id`.
- **Single-transaction booking & cancellation:** All seat-count mutations happen strictly inside `prisma.$transaction(...)` using row-level locks (`SELECT ... FOR UPDATE`), preventing race conditions without application-level mutexes that break across processes.

---
[ ] Reviewed
