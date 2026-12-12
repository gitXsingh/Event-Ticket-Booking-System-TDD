# Acceptance Criteria

Organized by vertical slice (`AC-S*`). Each criterion represents one observable, testable behavior (`[ ]` updated to `[x]` when verified by passing tests).

---

## Slice 1: Walking Skeleton & Database Foundation
- [ ] **AC-S1-01:** Backend starts with validated environment variables and fails fast with a clear error if `DATABASE_URL` or `JWT_SECRET` is missing.
- [ ] **AC-S1-02:** `GET /api/health` returns `200 OK` and confirms PostgreSQL connectivity.
- [ ] **AC-S1-03:** Prisma schema and SQL migrations apply cleanly to a fresh PostgreSQL database, creating `users`, `events`, and `bookings` tables with `UNIQUE` and `CHECK` constraints intact.
- [ ] **AC-S1-04:** Unmatched routes return a consistent JSON `404` error envelope, and unexpected internal errors are caught by centralized error middleware without leaking stack traces in production.

## Slice 2: Authentication & Role-Based Authorization
- [ ] **AC-S2-01:** `POST /api/auth/register` creates a new user with `role = USER`, returns `201 Created` with user summary (excluding `passwordHash`), and stores a `bcrypt`-hashed password in PostgreSQL.
- [ ] **AC-S2-02:** `POST /api/auth/register` rejects invalid email, short/weak password, missing name, or duplicate email (`409 Conflict` for duplicate email, `400` for validation errors).
- [ ] **AC-S2-03:** `POST /api/auth/register` ignores or rejects any client-supplied `role` field so public registration can never create an `ADMIN`.
- [ ] **AC-S2-04:** `POST /api/auth/login` returns `200 OK` with a signed JWT and user summary for valid credentials.
- [ ] **AC-S2-05:** `POST /api/auth/login` rejects wrong password or unknown email with `401 Unauthorized` and a generic invalid-credentials message.
- [ ] **AC-S2-06:** Protected routes reject missing, malformed, or expired Bearer tokens with `401 Unauthorized`.
- [ ] **AC-S2-07:** Admin-only routes reject authenticated `USER` tokens with `403 Forbidden` and permit authenticated `ADMIN` tokens.
- [ ] **AC-S2-08:** Frontend Registration and Login pages validate inputs, display server error messages clearly, persist auth state, and redirect authenticated users to the events dashboard.

## Slice 3: Event Catalog, Browsing & Search
- [ ] **AC-S3-01:** `GET /api/events` returns `200 OK` with upcoming events (`eventDateTime > now`) sorted ascending by `eventDateTime`, excluding past events.
- [ ] **AC-S3-02:** `GET /api/events/search` filters events accurately by `name` (partial, case-insensitive) and `venue` (partial, case-insensitive).
- [ ] **AC-S3-03:** `GET /api/events/search` filters events accurately by `category` (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`), rejecting invalid category values with `400 Bad Request`.
- [ ] **AC-S3-04:** `GET /api/events/search` filters events accurately by `startDate` / `endDate` and `minPrice` / `maxPrice`, rejecting inverted ranges (`startDate > endDate` or `minPrice > maxPrice`) with `400 Bad Request`.
- [ ] **AC-S3-05:** `GET /api/events/search` returns an empty list (`200 OK`, `[]`) when no events match the combined filters.
- [ ] **AC-S3-06:** Frontend Upcoming Events Dashboard and Event Search/Filter controls render upcoming events, update results cleanly on filter changes, and show an accessible empty state when no events match.

## Slice 4: Admin Event Management
- [ ] **AC-S4-01:** `POST /api/events` as `ADMIN` creates an event with unique `eventCode`, valid category, future `eventDateTime`, `ticketPrice >= 0`, and `availableSeats >= 0`, returning `201 Created`.
- [ ] **AC-S4-02:** `POST /api/events` rejects duplicate `eventCode` (enforced by PostgreSQL `UNIQUE` constraint) with `409 Conflict` and a clear error message.
- [ ] **AC-S4-03:** `PUT /api/events/:id` as `ADMIN` updates event attributes and rejects conflicting `eventCode` values with `409 Conflict` and unknown IDs with `404 Not Found`.
- [ ] **AC-S4-04:** `DELETE /api/events/:id` as `ADMIN` deletes an eligible event (`200`/`204`), returns `404` for unknown IDs, and returns `409 Conflict` if bookings exist for that event (preserving booking history).
- [ ] **AC-S4-05:** `POST /api/events/:id/add-seats` as `ADMIN` increments `availableSeats` atomically by `seats` (`integer >= 1`) and rejects non-positive/non-integer values with `400 Bad Request`.
- [ ] **AC-S4-06:** All admin event mutation endpoints reject unauthenticated requests (`401`) and non-admin users (`403`).
- [ ] **AC-S4-07:** Frontend Admin Dashboard is accessible only to `ADMIN` users and supports creating, updating, deleting events, and adding seats with clear validation and duplicate-code feedback.

## Slice 5: Transactional Ticket Booking
- [ ] **AC-S5-01:** `POST /api/events/:id/book` as an authenticated user with `{ "tickets": N }` (`N >= 1` integer, `N <= availableSeats`, future event) atomically reduces `availableSeats` by `N` and persists a `CONFIRMED` booking with `totalPrice = ticketPrice * N`, returning `201 Created`.
- [ ] **AC-S5-02:** Unauthenticated requests to `POST /api/events/:id/book` return `401 Unauthorized` without modifying seats.
- [ ] **AC-S5-03:** Invalid `tickets` values (`0`, `-1`, `1.5`, missing, string) return `400 Bad Request` without modifying seats.
- [ ] **AC-S5-04:** Requests exceeding `availableSeats` (including sold-out `availableSeats === 0`) return `409 Conflict` without modifying seats or creating a booking.
- [ ] **AC-S5-05:** Requests to book an event whose `eventDateTime <= now` return `409 Conflict` without modifying seats or creating a booking.
- [ ] **AC-S5-06:** Requests for a non-existent event ID return `404 Not Found`.
- [ ] **AC-S5-07:** **Concurrency:** Given an event with `5` `availableSeats`, two simultaneous `POST /api/events/:id/book` requests for `4` tickets each result in **exactly one** `201 Created` booking (leaving `availableSeats = 1`) and **one** `409 Conflict` failure (creating zero extra bookings).
- [ ] **AC-S5-08:** Updating `ticketPrice` on an event after a booking is created does not alter the persisted `totalPrice` on existing bookings.
- [ ] **AC-S5-09:** Frontend Event Booking interface lets authenticated users choose ticket quantity, disables booking when sold out or started, and displays a clear confirmation view after booking.

## Slice 6: Booking History & Atomic Cancellation
- [ ] **AC-S6-01:** `GET /api/bookings/me` returns `200 OK` with only the authenticated user's bookings (ordered newest first), including event info, `tickets`, `totalPrice`, `bookedAt`, and `status`.
- [ ] **AC-S6-02:** `GET /api/bookings/me` never exposes bookings belonging to other users (`401` if unauthenticated).
- [ ] **AC-S6-03:** `POST /api/bookings/:id/cancel` by the original booking owner before `eventDateTime` atomically sets `status = CANCELLED` and increments `event.availableSeats` by `booking.tickets`, returning `200 OK`.
- [ ] **AC-S6-04:** `POST /api/bookings/:id/cancel` by a different user (including another `USER` or non-owner) returns `403 Forbidden` without changing status or seats.
- [ ] **AC-S6-05:** `POST /api/bookings/:id/cancel` after `eventDateTime` returns `409 Conflict` without changing status or seats.
- [ ] **AC-S6-06:** `POST /api/bookings/:id/cancel` on an already `CANCELLED` booking returns `409 Conflict` and never restores seats a second time.
- [ ] **AC-S6-07:** **Concurrency:** Two simultaneous `POST /api/bookings/:id/cancel` requests for the same `CONFIRMED` booking result in **exactly one** `200 OK` cancellation (restoring `tickets` once) and **one** `409 Conflict`.
- [ ] **AC-S6-08:** Frontend My Bookings page displays booking history with status indicators (`CONFIRMED` / `CANCELLED`), enables Cancel only for eligible future `CONFIRMED` bookings, and updates both booking status and event seat availability upon cancellation.

## Slice 7: End-to-End Verification & Responsive Accessibility
- [ ] **AC-S7-01:** Complete Playwright E2E journeys pass against a real PostgreSQL backend (register → login → search/filter → book → view history → cancel → verify seat restoration; admin login → create/update/add seats/delete event; sold-out/past-event UI disablement).
- [ ] **AC-S7-02:** All pages meet WCAG AA contrast, keyboard navigation, semantic landmarks, and responsive mobile/desktop layout checks without console errors.

---
[ ] Reviewed
