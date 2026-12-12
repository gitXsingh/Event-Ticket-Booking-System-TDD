# Business Rules & Risk Register

## 1. Authoritative Business & Database Rules (`BR-*`)

### Unique Event Codes (`BR-EVT`)
- **BR-EVT-01:** `eventCode` must be globally unique across all events, enforced by a PostgreSQL `UNIQUE` constraint (normalized/trimmed, e.g., uppercase trim at validation so `"EVT-100"` and `"evt-100"` do not collide unintentionally—see [technical-decisions.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/technical-decisions.md)).
- **BR-EVT-02:** Duplicate `eventCode` violations during `POST /api/events` or `PUT /api/events/:id` (e.g., Prisma `P2002`) must be caught and mapped to HTTP `409 Conflict` with a clear, user-safe error message—never an unhandled `500`.
- **BR-EVT-03:** `category` must be one of the four supported values: `CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`.
- **BR-EVT-04:** `ticketPrice` must be non-negative (`>= 0`, finite, up to 2 decimal places). `availableSeats` on creation must be a whole number `>= 0`; seats added via `/add-seats` must be a whole number `>= 1`.

### Ticket Availability & Input Integrity (`BR-SEAT`)
- **BR-SEAT-01:** `availableSeats` must never become negative, enforced both in transactional service logic and via a PostgreSQL `CHECK (available_seats >= 0)` constraint.
- **BR-SEAT-02:** Booking requests must provide `tickets` as a safe positive integer (`Number.isInteger(tickets) && tickets >= 1`). Floats (`1.5`), zero, negatives, strings, or missing values are rejected with `400 Bad Request`.
- **BR-SEAT-03:** Requests where `tickets > availableSeats` are rejected with `409 Conflict` (or `400`—standardized in [api-design.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/api-design.md) as `409 Conflict` for insufficient seats) without altering `availableSeats` or inserting a booking.

### Past Events & Temporal Rules (`BR-TIME`)
- **BR-TIME-01:** Bookings are forbidden once the event has started (`eventDateTime <= now` in UTC). Rejected with `409 Conflict` / `400` without modifying seats.
- **BR-TIME-02:** Cancellations are forbidden once the event has started (`eventDateTime <= now` in UTC).
- **BR-TIME-03:** `GET /api/events` returns upcoming events (`eventDateTime > now`) by default, ordered chronologically (`eventDateTime ASC`).
- **BR-TIME-04:** Event creation via `POST /api/events` should require `eventDateTime > now` (preventing accidentally creating already-expired events; noted in assumptions/decisions).

### Booking Consistency & Historical Preservation (`BR-BOOK`)
- **BR-BOOK-01:** `totalPrice` is computed on the backend as `event.ticketPrice * tickets` at booking time and stored persistently on the `Booking` row. Later `PUT /api/events/:id` price edits must never alter historical `totalPrice` values.
- **BR-BOOK-02:** Every booking has `status` in `{ CONFIRMED, CANCELLED }`. Cancelled bookings remain in history for auditability (`GET /api/bookings/me`) and must never be counted as active seat reservations.
- **BR-BOOK-03:** Deleting an event with existing bookings (`CONFIRMED` or historical) must preserve booking consistency—either reject deletion when bookings exist (`409 Conflict`) or follow an explicit policy (recommended: reject deletion if `CONFIRMED` bookings exist, and disallow or restrict delete if any bookings exist so historical booking records are never orphaned; captured as an explicit decision in [technical-decisions.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/technical-decisions.md)).

### Concurrency & Atomicity (`BR-CONC`)
- **BR-CONC-01 (Concurrent Booking Serialization):** When multiple concurrent requests attempt to book the same event (e.g., `availableSeats = 5`, two simultaneous requests for `tickets = 4`), execution must serialize at the database row level inside a PostgreSQL transaction (`SELECT ... FOR UPDATE` on the `Event` row or conditional atomic `UPDATE ... WHERE available_seats >= $tickets AND event_date_time > NOW()`). Exactly one request commits (`availableSeats` becomes `1`, 1 booking created); the other rolls back cleanly with `409 Conflict` and creates zero booking rows.
- **BR-CONC-02 (Atomic & Idempotent-Safe Cancellation):** Cancellation must run inside a PostgreSQL transaction that locks the `Booking` row (`FOR UPDATE`), verifies ownership, future `eventDateTime`, and `status = 'CONFIRMED'` (or performs a conditional atomic `UPDATE bookings SET status = 'CANCELLED' WHERE id = $1 AND user_id = $2 AND status = 'CONFIRMED'`), and only if exactly 1 row transitioned from `CONFIRMED` to `CANCELLED` increments `events.available_seats` by `tickets`. Two concurrent cancel requests for the same booking must result in exactly one success and one `409 Conflict` (already cancelled), never restoring seats twice.

### Security & Ownership (`BR-SEC`)
- **BR-SEC-01:** Passwords must be hashed with `bcrypt` (cost factor `>= 10`) and never returned in any API response or logged.
- **BR-SEC-02:** All authorization, ownership, input validation, pricing, and timing checks must be enforced server-side. Frontend disabling/hiding is UX only and never relied upon for security.
- **BR-SEC-03:** `POST /api/bookings/:id/cancel` must verify `booking.userId === req.user.id`. Even an `ADMIN` (unless explicitly specified otherwise) or another `USER` cannot cancel someone else's booking; unauthorized cancellation returns `403 Forbidden`.
- **BR-SEC-04:** JWT secret must come from environment configuration (`JWT_SECRET`, required at startup with no hardcoded production fallback). Tokens must include expiration (`exp`).

---

## 2. Security & Concurrency Risk Register

| Risk ID | Risk Description | Severity | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **RSK-01** | **Overbooking Race Condition (Lost Update / Check-Then-Act):** Two concurrent requests read `availableSeats = 5` and both decrement by `4`, yielding `-3` or two bookings for 8 total seats. | Critical | Lock the `Event` row inside `prisma.$transaction` via `SELECT id, ticket_price, available_seats, event_date_time FROM events WHERE id = $1 FOR UPDATE`, re-check rules in the transaction, update seats, and enforce `CHECK (available_seats >= 0)` in PostgreSQL. |
| **RSK-02** | **Double Cancellation Seat Inflation:** Two simultaneous `POST /api/bookings/:id/cancel` requests both read `status = CONFIRMED` and add `tickets` back twice. | Critical | Lock the `Booking` row (`FOR UPDATE`) or execute atomic `UPDATE bookings SET status = 'CANCELLED' WHERE id = $1 AND status = 'CONFIRMED' RETURNING ...` inside the transaction; only restore `availableSeats` when `rowCount === 1`. |
| **RSK-03** | **Deadlock Between Booking & Cancellation/Admin Updates:** Transactions locking `events` then `bookings` vs. `bookings` then `events`. | High | Enforce a **consistent lock acquisition order** across all transactions: always lock `Event` first (or lock `Booking` only after checking `eventId`, or acquire `Event` lock first via join/subquery) and keep transactions short with zero external I/O inside. |
| **RSK-04** | **Privilege Escalation on Registration:** Attacker passes `"role": "ADMIN"` in `POST /api/auth/register` body. | High | Strictly whitelist `name`, `email`, `password` in registration schema; reject/ignore any client-supplied `role` and hardcode `Role.USER` in the auth service. |
| **RSK-05** | **IDOR on Booking History / Cancellation:** User passes another user's `bookingId` to `/cancel` or tampers with user ID query params. | High | `/api/bookings/me` reads `userId` solely from verified JWT `sub`; `/api/bookings/:id/cancel` checks `booking.userId === req.user.id` and returns `403 Forbidden` on mismatch. |
| **RSK-06** | **Client-Side Price / Total Tampering:** Client attempts to pass `totalPrice: 0` or `ticketPrice: 1` during booking. | High | Booking endpoint accepts only `{ tickets }`; backend computes `totalPrice` exclusively from the locked DB `Event.ticketPrice`. |
| **RSK-07** | **Weak/Default JWT Secret or Algorithm Confusion:** Empty `JWT_SECRET` or `alg: none` token acceptance. | High | Validate `JWT_SECRET` length at server boot (`fail-fast`); explicitly specify allowed signing/verification algorithm (`HS256`) in `jwt.verify`. |
| **RSK-08** | **SQL Injection in Dynamic Search Filters:** Unparameterized query building for `name`, `venue`, `date`, `price`. | High | Use Prisma typed query builders (`contains` with `mode: 'insensitive'`, `gte`/`lte`) or parameterized `$queryRaw` tagged templates exclusively—never string concatenation. |
| **RSK-09** | **Event Deletion Breaking Booking History:** Deleting an event cascades and destroys user booking history or fails with raw `500` FK violation. | Medium | Explicitly guard `DELETE /api/events/:id` in service logic (reject with `409 Conflict` if bookings exist, or see Decision `TD-04`) and handle Prisma `P2003` cleanly. |
| **RSK-10** | **Clock Skew / Timezone Mismatch on Event Start:** Local vs. UTC date comparison allowing past-event bookings. | Medium | Store all timestamps in UTC (`TIMESTAMPTZ`), require ISO-8601 UTC inputs/outputs, and compare against PostgreSQL/UTC `NOW()`. |

---
[ ] Reviewed
