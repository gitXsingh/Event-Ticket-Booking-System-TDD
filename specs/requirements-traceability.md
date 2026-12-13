# Requirements Traceability Matrix

Maps every functional requirement (`FR-*`) and business rule (`BR-*`) to acceptance criteria (`AC-*`), architectural modules, and test scenarios (`TS-*` defined in [testing-strategy.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/testing-strategy.md)).

## 1. Functional & Business Rule Matrix

| Req / Rule ID | Summary | Acceptance Criteria | Backend / Frontend Components | Test Scenarios |
| :--- | :--- | :--- | :--- | :--- |
| `FR-AUTH-01`, `BR-SEC-01` | User registration & bcrypt hashing | `AC-S2-01`, `AC-S2-02`, `AC-S2-03` | `auth.routes`, `auth.controller`, `auth.service`, `user.repository`, `auth.validation` | `TS-UNIT-01`, `TS-API-01`, `TS-API-02`, `TS-API-03`, `TS-DB-01` |
| `FR-AUTH-02`, `FR-AUTH-03` | Login, JWT issuance, USER/ADMIN roles | `AC-S2-03`, `AC-S2-04`, `AC-S2-05` | `auth.service`, `jwt.util`, `password.util` | `TS-UNIT-02`, `TS-API-04`, `TS-API-05` |
| `FR-AUTH-04`, `BR-SEC-04` | JWT auth middleware & RBAC guards | `AC-S2-06`, `AC-S2-07` | `authenticate.middleware`, `authorize.middleware`, `env.config` | `TS-AUTH-01`, `TS-AUTH-02`, `TS-AUTH-03` |
| `FR-EVT-01`, `BR-EVT-03`, `BR-EVT-04` | Event entity, categories, price/seat checks | `AC-S1-03`, `AC-S4-01` | `prisma/schema.prisma`, `event.validation` | `TS-DB-02`, `TS-VAL-01`, `TS-VAL-02` |
| `FR-EVT-02`, `FR-EVT-03`, `BR-EVT-01`, `BR-EVT-02` | Admin create/update event & unique `eventCode` | `AC-S4-01`, `AC-S4-02`, `AC-S4-03`, `AC-S4-06` | `event.controller`, `event.service`, `event.repository`, `errorHandler.middleware` | `TS-API-06`, `TS-API-07`, `TS-DB-03`, `TS-AUTH-04` |
| `FR-EVT-04`, `BR-BOOK-03` | Admin delete event & booking integrity | `AC-S4-04`, `AC-S4-06` | `event.service`, `event.repository` | `TS-API-08`, `TS-DB-04` |
| `FR-EVT-05`, `BR-EVT-04` | Admin add seats | `AC-S4-05`, `AC-S4-06` | `event.controller`, `event.service`, `event.repository` | `TS-API-09`, `TS-VAL-03` |
| `FR-EVT-06`, `BR-TIME-03` | Browse upcoming events | `AC-S3-01` | `event.controller`, `event.service`, `event.repository` | `TS-API-10` |
| `FR-SRCH-01` | Multi-criteria search & filter | `AC-S3-02`, `AC-S3-03`, `AC-S3-04`, `AC-S3-05` | `event.controller`, `event.service`, `event.repository`, `event.validation` | `TS-API-11`, `TS-API-12`, `TS-VAL-04` |
| `FR-BOOK-01`, `FR-BOOK-02`, `FR-BOOK-03`, `BR-SEAT-01..03`, `BR-TIME-01`, `BR-BOOK-01` | Ticket booking, validation, price snapshot, seat decrement | `AC-S5-01`..`AC-S5-06`, `AC-S5-08` | `booking.controller`, `booking.service`, `booking.repository`, `booking.validation` | `TS-UNIT-03`, `TS-API-13`..`TS-API-17`, `TS-DB-05`, `TS-VAL-05` |
| `BR-CONC-01` | Concurrent booking serialization (5 seats, two 4-ticket requests) | `AC-S5-07` | `booking.service`, `booking.repository` (`$transaction` + `FOR UPDATE`) | `TS-CONC-01`, `TS-CONC-02` |
| `FR-HIST-01`, `FR-HIST-02`, `BR-BOOK-02`, `BR-SEC-03` | Personal booking history & owner isolation | `AC-S6-01`, `AC-S6-02` | `booking.controller`, `booking.service`, `booking.repository` | `TS-API-18`, `TS-AUTH-05` |
| `FR-CANC-01`, `FR-CANC-02`, `BR-TIME-02`, `BR-CONC-02`, `BR-SEC-03` | Atomic booking cancellation & single seat restoration | `AC-S6-03`..`AC-S6-07` | `booking.controller`, `booking.service`, `booking.repository` | `TS-API-19`..`TS-API-22`, `TS-CONC-03` |
| `FR-UI-01` | Registration & Login pages | `AC-S2-08` | `RegisterPage`, `LoginPage`, `AuthContext` | `TS-FE-01`, `TS-FE-02`, `TS-E2E-01` |
| `FR-UI-02`, `FR-UI-03` | Upcoming events dashboard & search/filter UI | `AC-S3-06` | `EventsDashboardPage`, `EventSearchBar`, `EventCard` | `TS-FE-03`, `TS-FE-04`, `TS-E2E-02` |
| `FR-UI-04` | Event booking UI, disablement, confirmation | `AC-S5-09` | `EventBookingPage`, `BookingConfirmationCard` | `TS-FE-05`, `TS-FE-06`, `TS-E2E-03` |
| `FR-UI-05` | My Bookings history & cancel UI | `AC-S6-08` | `MyBookingsPage`, `BookingRow` | `TS-FE-07`, `TS-E2E-04` |
| `FR-UI-06` | Admin dashboard CRUD & add seats UI | `AC-S4-07` | `AdminDashboardPage`, `EventFormModal`, `AddSeatsModal` | `TS-FE-08`, `TS-E2E-05` |
| `FR-UI-07` | Responsive & accessible layout | `AC-S7-01`, `AC-S7-02` | `AppShell`, `Navbar`, shared UI primitives | `TS-FE-09`, `TS-E2E-06` |

## 2. Consistency & Coverage Audit

- **Every API endpoint in Section 2–6** (`register`, `login`, `POST/GET/PUT/DELETE /api/events`, `GET /api/events/search`, `POST /api/events/:id/add-seats`, `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`) is traced to an `FR-*`, `AC-*`, and `TS-*`.
- **Every SPA page in Section 8** (registration, login, upcoming events dashboard, search/filtering, booking interface, my bookings, admin dashboard) is traced to `FR-UI-*`, `AC-*`, and both component (`TS-FE-*`) and Playwright (`TS-E2E-*`) tests.
- **Zero orphaned rules:** Every `BR-*` rule has both an enforcement point in the backend architecture and at least one automated test scenario.

---
[ ] Reviewed

## Final Project-Readiness Audit

Audited against the current repository on 2026-12-12. This report records evidence from the current tree and
test runs. `PASS` means implementation and available tests support the requirement; `BLOCKED` means the test
could not execute because PostgreSQL was unreachable; `GAP` means evidence or implementation is missing;
`DOC-CONFLICT` means supplied documents disagree with the approved implementation decisions.

| Project area | Implementation evidence | Supporting tests | Status |
| :--- | :--- | :--- | :--- |
| Registration, bcrypt, duplicate email, default USER, safe response | `backend/src/modules/auth/auth.routes.ts`, `auth.service.ts`, `auth.validation.ts`, `user.repository.ts` | `backend/tests/unit/auth*.test.ts`, `backend/tests/integration/auth.registration.test.ts` | PASS |
| Login, normalized email, generic errors, cookie JWT, CSRF | `backend/src/modules/auth/auth.routes.ts`, `jwt.ts`, `session-cookie.ts`, `frontend/src/pages/AuthPages.tsx` | auth unit tests, `auth.login.test.ts`, `AuthPages.test.tsx` | PASS |
| JWT authentication and role authorization | `backend/src/middleware/authenticate.ts`, `authorize.ts`, `frontend/src/auth/RouteGuards.tsx` | `auth.middleware.test.ts`, `auth.authorization.test.ts`, `authorize.test.ts`, `App.test.tsx` | PASS for executable tests |
| Logout and session restoration | `auth.routes.ts`, `frontend/src/auth/AuthContext.tsx` | `auth.me.test.ts`, `auth.logout.test.ts`, `AuthContext.test.tsx` | PASS |
| Public event listing, details, pagination, ordering | `backend/src/modules/events/event.routes.ts`, `event.service.ts`, `event.repository.ts`, `frontend/src/pages/EventPages.tsx` | `event.listing.test.ts`, listing unit tests, `EventPages.test.tsx` | PASS |
| Event search and filters | event routes, validation, repository, and `EventPages.tsx` | `event.search.test.ts`, search unit tests, `EventPages.test.tsx` | PASS |
| Admin create/update/delete/add-seats | event routes/services, `frontend/src/pages/AdminDashboardPage.tsx`, `frontend/src/api/admin-api.ts` | event integration/unit suites, `AdminDashboardPage.test.tsx`, `admin-api.test.tsx` | PASS |
| Transactional booking and oversell protection | booking routes/service/repository and Prisma schema/migration | `booking.creation.test.ts`, booking unit/concurrency scenarios, `BookingControls.test.tsx` | PASS |
| Booking history ownership and pagination | booking routes/service and `MyBookingsPage.tsx` | `booking.history.test.ts`, history unit tests, `MyBookingsPage.test.tsx` | PASS |
| Cancellation ownership, timing, atomic seat restoration | booking routes/service/repository and `MyBookingsPage.tsx` | `booking.cancellation.test.ts`, cancellation unit tests, `MyBookingsPage.test.tsx` | PASS |
| React/HTML/CSS/Tailwind foundation | React/TypeScript pages and semantic elements; `frontend/src/index.css` imports Tailwind v4; Vite plugin is in `frontend/vite.config.ts` | frontend component/page tests and build | PASS for React/HTML/CSS; GAP if meaningful Tailwind utility usage is mandatory because styling is primarily custom CSS |
| Responsive/accessibility requirements | semantic forms, labels, focus styles, responsive CSS, theme support | component tests, responsive Playwright tests, and screenshot review | PARTIAL; no automated WCAG audit is configured |
| End-to-end journeys | `frontend/e2e/*.spec.ts`, Playwright desktop/mobile projects | real frontend/backend/PostgreSQL Playwright suite: 10 passed | PASS |

### Integration environment finding

`docker-compose.yml` defines PostgreSQL 16 on host port 5432 and `backend/.env.example` points both
`DATABASE_URL` and `TEST_DATABASE_URL` at `localhost:5432`. Docker Desktop PostgreSQL was restored and
the complete backend suite was executed against the real test database: 41 test files and 214 tests passed.
The Playwright suite also used the real PostgreSQL test database and passed 10 desktop/mobile browser tests.
No in-memory substitute or weakened assertion was introduced.

### Genuine documentation/specification conflicts

- `FR-EVT-03` mentions updating `eventCode`, while `docs/api-design.md` and the approved decision make
  `eventCode` immutable through PUT.
- Some traceability rows name controller files that do not exist; this repository uses route/service/repository
  modules instead.
- Acceptance criteria remain unchecked in the original specification files; this audit records actual results
  without rewriting those specifications.

### Delivery gaps remaining

1. Add an automated WCAG audit if AC-S7-02 is a hard project gate.
2. Add automated responsive and WCAG checks if AC-S7-02 is a hard project gate.
3. Export available Codex/Bee conversation history into root `prompts/` if the project requires it.
