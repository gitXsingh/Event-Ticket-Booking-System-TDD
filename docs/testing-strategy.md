# Testing Strategy & Scenario Inventory

## 1. Red-Green-Refactor Discipline

All implementation follows Bee's strict **TDD** workflow (`bee-ping-pong` + `tdd-practices`):

1. **RED:** Write **one** failing test for the next ZOMBIE behavior (*Zero, One, Many, Boundary, Interface, Exception*) and execute the test runner to confirm it fails for the expected reason.
2. **GREEN:** Implement the minimum production code needed to make that test pass.
3. **REFACTOR:** Improve naming, remove duplication, and verify architectural boundaries while keeping all tests green.
4. **NO FALSE CLAIMS:** Tests are reported as passing only after executing the full relevant suite post-edit and observing real PostgreSQL / browser results.

## 2. Test Pyramid & Environment

| Layer | Tools | Target | Isolation Strategy |
| :--- | :--- | :--- | :--- |
| **Unit** | `Vitest` | Validation schemas, price math, JWT/password helpers, service rules with mocked repos | Pure in-memory, zero DB/network |
| **API & DB Integration** | `Vitest` + `Supertest` + `Prisma` | All Express routes, middleware, PostgreSQL `UNIQUE`/`CHECK` constraints, transactions | Real dedicated PostgreSQL test database (`DATABASE_URL_TEST`); `TRUNCATE ... CASCADE` between tests; sequential execution for DB suites (`fileParallelism: false` or isolated schemas) |
| **Concurrency** | `Vitest` + `Supertest` (`Promise.all`) | Parallel booking and cancellation races against real PostgreSQL | `Promise.all` firing simultaneous HTTP requests against committed seed rows |
| **Frontend Component** | `Vitest` + `React Testing Library` | Forms, filters, disabled states, role guards, error banners | Mocked API module; tests behavior and ARIA roles, not Tailwind classes |
| **End-to-End** | `Playwright` | Full browser journeys (Register → Search → Book → Cancel; Admin CRUD) | Real Vite frontend + Express backend + PostgreSQL test DB |

---

## 3. Comprehensive Test Scenario Inventory (`TS-*`)

### Unit Tests (`TS-UNIT`)
- **TS-UNIT-01:** Password helper hashes plain text and verifies match/mismatch via `bcrypt`.
- **TS-UNIT-02:** JWT helper signs payload (`sub`, `email`, `role`) with expiration and rejects tampered/expired tokens.
- **TS-UNIT-03:** Booking price calculator computes exact fixed-decimal `totalPrice = ticketPrice * tickets` without floating-point drift (e.g., `19.99 * 3 === 59.97`).

### Validation Tests (`TS-VAL`)
- **TS-VAL-01:** Event schema rejects invalid `category`, empty `eventCode`, negative `ticketPrice`, negative or fractional `availableSeats`.
- **TS-VAL-02:** Auth registration schema rejects malformed email, password `< 8` chars, and strips/rejects `role`.
- **TS-VAL-03:** Add-seats schema rejects `0`, `-5`, `2.5`, and non-numeric `seats`.
- **TS-VAL-04:** Event search query schema rejects `minPrice > maxPrice`, `startDate > endDate`, negative prices, and unknown `category`.
- **TS-VAL-05:** Booking schema rejects `tickets = 0`, `-1`, `1.5`, missing field, or string `"2"`.

### Database Integration Tests (`TS-DB`)
- **TS-DB-01:** Inserting duplicate user `email` triggers PostgreSQL unique constraint violation (`P2002`).
- **TS-DB-02:** SQL `CHECK` constraints reject `available_seats < 0` on `events` and `tickets < 1` on `bookings` even via raw SQL.
- **TS-DB-03:** Inserting or updating duplicate `event_code` fails at PostgreSQL `UNIQUE` constraint level.
- **TS-DB-04:** `ON DELETE RESTRICT` prevents deleting an `Event` that has referenced `bookings` rows.
- **TS-DB-05:** Updating `events.ticket_price` leaves existing `bookings.total_price` untouched.

### Authentication & Authorization Tests (`TS-AUTH`)
- **TS-AUTH-01:** Protected endpoints (`/api/events/:id/book`, `/api/bookings/me`, `/api/bookings/:id/cancel`) return `401` with a missing, malformed, or expired session cookie.
- **TS-AUTH-01b:** State-changing authenticated requests without a valid `X-CSRF-Token` return `403` and do not mutate application state.
- **TS-AUTH-02:** Admin endpoints (`POST/PUT/DELETE /api/events*`, `POST /api/events/:id/add-seats`) return `403` when authenticated as `USER`.
- **TS-AUTH-03:** Admin endpoints succeed when authenticated as `ADMIN`.
- **TS-AUTH-04:** Public endpoints (`GET /api/events`, `GET /api/events/search`) succeed without an `Authorization` header.
- **TS-AUTH-05:** `POST /api/bookings/:id/cancel` returns `403` when user B attempts to cancel user A's booking.

### API Integration Tests (`TS-API`)
- **TS-API-01:** `POST /api/auth/register` creates `USER`, returns `201` + token, omits `passwordHash`.
- **TS-API-02:** `POST /api/auth/register` returns `409` on duplicate email (case-insensitive).
- **TS-API-03:** `POST /api/auth/register` ignores/rejects `"role": "ADMIN"` escalation attempt.
- **TS-API-04:** `POST /api/auth/login` returns `200` + valid JWT for valid credentials.
- **TS-API-05:** `POST /api/auth/login` returns `401` for wrong password or unknown email.
- **TS-API-06:** `POST /api/events` creates event (`201`) and returns `409` on duplicate `eventCode`.
- **TS-API-07:** `PUT /api/events/:id` updates fields (`200`), returns `409` on conflicting `eventCode`, `404` on unknown ID.
- **TS-API-08:** `DELETE /api/events/:id` deletes event with no bookings (`200`) and returns `409` when bookings exist.
- **TS-API-09:** `POST /api/events/:id/add-seats` increments `availableSeats` accurately (`200`).
- **TS-API-10:** `GET /api/events` returns upcoming events sorted ascending by `eventDateTime` and excludes past events.
- **TS-API-11:** `GET /api/events/search` filters by `name`, `venue`, `category`, `startDate`/`endDate`, `minPrice`/`maxPrice` individually and combined.
- **TS-API-12:** `GET /api/events/search` returns `200` with `[]` when zero events match.
- **TS-API-13:** `POST /api/events/:id/book` books `N` tickets, reduces `availableSeats` by `N`, stores `totalPrice = ticketPrice * N` and `status = CONFIRMED` (`201`).
- **TS-API-14:** `POST /api/events/:id/book` rejects `tickets > availableSeats` with `409` and leaves `availableSeats` unchanged.
- **TS-API-15:** `POST /api/events/:id/book` rejects past events with `409` and leaves `availableSeats` unchanged.
- **TS-API-16:** `POST /api/events/:id/book` returns `404` for unknown event ID and `400` for invalid ticket input without side effects.
- **TS-API-17:** Event price change after booking preserves original `booking.totalPrice` in `GET /api/bookings/me`.
- **TS-API-18:** `GET /api/bookings/me` returns only the logged-in user's bookings with event metadata.
- **TS-API-19:** `POST /api/bookings/:id/cancel` flips status to `CANCELLED`, restores `availableSeats`, and returns `200`.
- **TS-API-20:** `POST /api/bookings/:id/cancel` rejects cancelling after event start (`409`) without restoring seats.
- **TS-API-21:** `POST /api/bookings/:id/cancel` rejects cancelling an already-cancelled booking (`409`) without double-restoring seats.
- **TS-API-22:** Cancelled booking remains in `GET /api/bookings/me` with `status = CANCELLED` and does not block subsequent bookings for restored seats.

### Concurrency Tests (`TS-CONC`) — Real PostgreSQL
- **TS-CONC-01 (5 seats, two simultaneous 4-ticket requests):** Seed event with `availableSeats = 5`; launch two `POST /api/events/:id/book` (`tickets: 4`) via `Promise.all` for User A and User B. Assert: one returns `201`, one returns `409`, DB has `available_seats === 1`, and `COUNT(*) FROM bookings WHERE event_id = ...` equals `1`.
- **TS-CONC-02 (Burst multi-user exhaustion):** Seed event with `availableSeats = 10`; fire `6` simultaneous requests for `3` tickets each. Assert: exactly `3` succeed (`201`), `3` fail (`409`), `available_seats === 1`, `SUM(tickets) === 9`.
- **TS-CONC-03 (Double cancellation race):** Seed `CONFIRMED` booking (`tickets = 3`, event `available_seats = 2`); fire two simultaneous `POST /api/bookings/:id/cancel` requests via `Promise.all`. Assert: one returns `200`, one returns `409`, `available_seats === 5` (never `8`), and `status === 'CANCELLED'`.

### Frontend Component Tests (`TS-FE`) — React Testing Library
- **TS-FE-01:** `RegisterPage` validates required fields, displays API conflict error, and navigates on success.
- **TS-FE-02:** `LoginPage` submits credentials, renders invalid-credential error alert, and updates auth context.
- **TS-FE-03:** `EventsDashboardPage` renders upcoming events and handles loading/empty/error states.
- **TS-FE-04:** `EventSearchBar` emits combined filter queries (`name`, `venue`, `category`, date range, price range) and resets filters cleanly.
- **TS-FE-05:** `EventBookingPage` disables booking CTA when event is sold out (`availableSeats === 0`) or started, and bounds quantity input.
- **TS-FE-06:** `BookingConfirmationCard` displays booking ID, event name, ticket count, total price, and timestamp upon successful booking.
- **TS-FE-07:** `MyBookingsPage` renders booking list, disables/hides Cancel for `CANCELLED` or past-event bookings, and updates UI after cancellation.
- **TS-FE-08:** `AdminDashboardPage` restricts non-admins and handles create, edit, delete, and add-seats forms including duplicate-code errors.
- **TS-FE-09:** `Navbar` / `AppShell` expose semantic landmarks (`nav`, `main`), keyboard focus, and role-appropriate links.

### End-to-End Tests (`TS-E2E`) — Playwright
- **TS-E2E-01:** Visitor registers → logs in → lands on Upcoming Events Dashboard.
- **TS-E2E-02:** User searches and filters events by category, venue, date, and price range.
- **TS-E2E-03:** User selects an event → books 2 tickets → sees confirmation → verifies remaining seat count decremented.
- **TS-E2E-04:** User opens My Bookings → verifies booking details → cancels booking → sees `CANCELLED` status and restored event seat availability.
- **TS-E2E-05:** Admin logs in → creates event → tests duplicate `eventCode` error handling → adds seats → edits event → deletes unused event.
- **TS-E2E-06:** Sold-out / started events show disabled booking controls in the UI, and responsive mobile viewport (`375x812`) renders without horizontal overflow or console errors.

---
[ ] Reviewed
