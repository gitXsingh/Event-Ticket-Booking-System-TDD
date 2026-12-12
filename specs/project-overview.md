# Project Overview — Event Ticket Booking System

## 1. Purpose & Vision

Build a full-stack **Event Ticket Booking System** with high backend correctness, strict PostgreSQL transactional integrity, modular TypeScript architecture, and a responsive, accessible React single-page application. All features are developed specification-first and driven by automated tests following the Red-Green-Refactor cycle.

- **Repository:** `https://github.com/gitXsingh/Event-Ticket-Booking-System-TDD.git`
- **Risk Classification:** `HIGH` (authentication, role-based access control, seat-inventory concurrency, monetary price snapshots, and atomic PostgreSQL transactions).
- **Workflow Baseline:** Bee specification-first + Red-Green-Refactor (`bee-ping-pong` / `tdd-practices` ZOMBIE ordering + `collaboration-loop`).

## 2. User Roles & Personas

| Role | Identifier | Capabilities |
| :--- | :--- | :--- |
| **Unauthenticated Visitor** | `GUEST` | Register an account, log in, browse upcoming events, search/filter events. Cannot book tickets or view booking history. |
| **Registered User** | `USER` | All visitor capabilities, plus book tickets for upcoming events, view own booking history, and cancel own eligible bookings before event start. |
| **Administrator** | `ADMIN` | All user capabilities (or dedicated admin operations), plus create events, update events, delete events, and add seats to existing events. |

## 3. Scope Boundaries

### In Scope
- JWT-based user registration and login with `USER` and `ADMIN` roles (`bcrypt` password hashing).
- Event catalog management (`ADMIN`-only CRUD + seat capacity additions) with unique `eventCode` enforcement and four categories (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`).
- Public browsing of upcoming events and multi-criteria event search (`name`, `venue`, `category`, date range, price range).
- Transactional ticket booking (`POST /api/events/:id/book`) with concurrency safety, past-event rejection, and booking-time price capture.
- Personal booking history (`GET /api/bookings/me`) scoped strictly to the authenticated owner.
- Atomic booking cancellation (`POST /api/bookings/:id/cancel`) before event start with single-use seat restoration.
- Responsive, accessible React + Tailwind CSS SPA covering all required user and admin workflows.
- Full test suite: unit, API integration, PostgreSQL DB integration, concurrency, frontend component, and Playwright E2E tests.

### Explicit Out of Scope
To prevent scope creep, the following are **excluded** unless explicitly added later:
- External payment gateway integration (Stripe/Razorpay) or real card processing (bookings confirm immediately against seat availability; `totalPrice` is calculated and persisted).
- Interactive venue seat maps (row/seat numbers); capacity is tracked as an integer `availableSeats` pool.
- Email/SMS notifications, password reset emails, OAuth/social login, or multi-factor authentication.
- Waitlists, promo/discount codes, ticket PDF/QR generation, or partial booking cancellations (cancellations apply to the entire booking record).
- Multi-currency support or dynamic surge pricing.

## 4. Vertical Slice Delivery Roadmap

Development proceeds one vertically sliced increment at a time (each slice verified end-to-end before moving to the next):

| Slice | Name | Core Deliverable |
| :--- | :--- | :--- |
| **Slice 1** | **Walking Skeleton & DB Foundation** | Workspace layout (`backend/`, `frontend/`), Prisma + PostgreSQL schema & migrations, centralized error handler, `/health` check, test harness against real PostgreSQL. |
| **Slice 2** | **Authentication & Role Authorization** | `POST /api/auth/register`, `POST /api/auth/login`, JWT middleware, `USER`/`ADMIN` role guards, Register & Login SPA pages. |
| **Slice 3** | **Event Catalog, Browsing & Search** | `GET /api/events`, `GET /api/events/search`, upcoming event filtering, Upcoming Events Dashboard & Search/Filter UI. |
| **Slice 4** | **Admin Event Management** | `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`, unique `eventCode` handling, Admin Dashboard UI. |
| **Slice 5** | **Transactional Ticket Booking** | `POST /api/events/:id/book` with `SELECT ... FOR UPDATE` concurrency control, price snapshot, Event Booking UI & confirmation. |
| **Slice 6** | **Booking History & Atomic Cancellation** | `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` with atomic single-restoration guard, My Bookings UI. |
| **Slice 7** | **E2E Verification, Polish & Delivery Docs** | Full Playwright user journeys, accessibility audit, screenshots, test execution report, `README.md`, `My AI Usage`, and `prompts/` archive. |

## 5. Cross-Document Map

| Document | Responsibility |
| :--- | :--- |
| [functional-requirements.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/specs/functional-requirements.md) | Numbered behavioral requirements (`FR-*`) across auth, events, booking, cancellation, and SPA pages. |
| [business-rules.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/specs/business-rules.md) | Non-negotiable domain invariants (`BR-*`), security controls, and concurrency/security risk register. |
| [acceptance-criteria.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/specs/acceptance-criteria.md) | Slice-by-slice testable `- [ ]` acceptance criteria (`AC-*`) and review gate. |
| [requirements-traceability.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/specs/requirements-traceability.md) | End-to-end mapping from `FR-*` / `BR-*` to `AC-*`, implementation modules, and `TS-*` test scenarios. |
| [architecture.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/architecture.md) | System architecture, dependency rules, backend module layout, and frontend page/component structure. |
| [database-design.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/database-design.md) | PostgreSQL/Prisma entities, relationships, `CHECK`/`UNIQUE` constraints, indexes, and locking mechanics. |
| [api-design.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/api-design.md) | REST endpoint inventory, HTTP status codes, request/response schemas, and error payloads. |
| [testing-strategy.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/testing-strategy.md) | Red-Green-Refactor discipline, test environment isolation, and numbered test scenario inventory (`TS-*`). |
| [technical-decisions.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/technical-decisions.md) | Technical choices, project assumptions, unresolved decisions awaiting approval, and git/AI usage rules. |

---
[ ] Reviewed
