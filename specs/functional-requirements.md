# Functional Requirements

All requirements use stable IDs (`FR-*`) for traceability. Exact REST payloads live in [api-design.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/api-design.md); strict domain invariants live in [business-rules.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/specs/business-rules.md).

## 1. Authentication & Authorization (`FR-AUTH`)

- **FR-AUTH-01 (User Registration):** Users can register via `POST /api/auth/register` with name, email, and password. Passwords are hashed using `bcrypt` before storage; duplicate emails are rejected.
- **FR-AUTH-02 (User Login):** Registered users can authenticate via `POST /api/auth/login` with email and password and receive a signed JWT containing user identity and role. Invalid credentials return an authentication error without revealing whether email or password failed.
- **FR-AUTH-03 (Role Support):** The system supports `USER` and `ADMIN` roles. Public self-registration always assigns `USER` (see [technical-decisions.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/technical-decisions.md) regarding admin provisioning).
- **FR-AUTH-04 (Protected Routes & RBAC):** Backend middleware verifies the signed JWT from the secure `httpOnly` session cookie on protected endpoints, attaches authenticated user context (`id`, `email`, `role`), and restricts admin-only endpoints to `ADMIN`. State-changing authenticated requests also require the synchronizer-token CSRF check.

## 2. Event Management & Search (`FR-EVT` / `FR-SRCH`)

- **FR-EVT-01 (Event Data Model):** Every event records `id`, unique `eventCode`, `name`, `venue`, `category` (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`), `eventDateTime`, `ticketPrice`, and `availableSeats`.
- **FR-EVT-02 (Admin Create Event):** Authenticated `ADMIN` users can create events via `POST /api/events`. Duplicate `eventCode` values are rejected cleanly.
- **FR-EVT-03 (Admin Update Event):** Authenticated `ADMIN` users can update event details via `PUT /api/events/:id`. Updating `eventCode` to an existing event's code is rejected.
- **FR-EVT-04 (Admin Delete Event):** Authenticated `ADMIN` users can delete an event via `DELETE /api/events/:id` (subject to referential integrity rules in `BR-BOOK-03`).
- **FR-EVT-05 (Admin Add Seats):** Authenticated `ADMIN` users can increment an event's `availableSeats` via `POST /api/events/:id/add-seats` with a positive whole number of additional seats.
- **FR-EVT-06 (Browse Upcoming Events):** Any user (authenticated or unauthenticated) can retrieve upcoming events via `GET /api/events`.
- **FR-SRCH-01 (Multi-Criteria Event Search):** Any user can search and filter events via `GET /api/events/search` by any combination of:
  - `name` (partial, case-insensitive match)
  - `venue` (partial, case-insensitive match)
  - `category` (exact category match)
  - `startDate` / `endDate` (date/time range)
  - `minPrice` / `maxPrice` (ticket price range)

## 3. Ticket Booking (`FR-BOOK`)

- **FR-BOOK-01 (Book Tickets):** Authenticated users can book one or more tickets for an upcoming event via `POST /api/events/:id/book` with `{ "tickets": <integer> }`.
- **FR-BOOK-02 (Seat Reduction & Persistence):** A valid booking atomically decrements `availableSeats` by `tickets` and creates a persistent booking record storing `userId`, `eventId`, `tickets`, `totalPrice` (`ticketPrice * tickets` at booking time), `bookedAt`, and `status = CONFIRMED`.
- **FR-BOOK-03 (Booking Rejection Isolation):** Any validation, authorization, timing, or availability failure rejects the request and leaves `availableSeats` and `bookings` unchanged.

## 4. Booking History (`FR-HIST`)

- **FR-HIST-01 (View Own Bookings):** Authenticated users can retrieve their own booking history via `GET /api/bookings/me`, returning event details (`name`, `eventCode`, `venue`, `category`, `eventDateTime`), `tickets`, `totalPrice`, `bookedAt`, and `status`.
- **FR-HIST-02 (Private Data Isolation):** `GET /api/bookings/me` derives the user strictly from the verified JWT and never exposes another user's bookings.

## 5. Booking Cancellation (`FR-CANC`)

- **FR-CANC-01 (Cancel Eligible Booking):** Authenticated users can cancel their own `CONFIRMED` booking via `POST /api/bookings/:id/cancel` prior to `eventDateTime`.
- **FR-CANC-02 (Atomic Status & Seat Restoration):** Cancellation atomically transitions `status` from `CONFIRMED` to `CANCELLED` and increments the event's `availableSeats` by the booking's `tickets`.

## 6. Frontend Single-Page Application (`FR-UI`)

- **FR-UI-01 (Authentication Pages):** Dedicated Registration and Login pages with client-side validation, server error display, and authenticated session persistence/routing.
- **FR-UI-02 (Upcoming Events Dashboard):** Landing/dashboard view displaying upcoming events with key metadata (name, code, venue, category badge, date/time, price, remaining seats, status).
- **FR-UI-03 (Event Search & Filtering):** Interactive search and filter controls for `name`, `venue`, `category`, date range, and price range wired to `GET /api/events/search`.
- **FR-UI-04 (Event Booking Interface & Confirmation):** Dedicated booking interface/view allowing ticket quantity selection (`>= 1`, bounded by `availableSeats`), disabling booking controls when sold out (`availableSeats === 0`) or already started (`eventDateTime <= now`), and displaying explicit booking confirmation details (booking ID, tickets, total price, timestamp).
- **FR-UI-05 (My Bookings Page):** Authenticated page listing the user's booking history with event info, ticket count, total price, booking date, status badge (`CONFIRMED` / `CANCELLED`), and a Cancel action enabled only for eligible (`CONFIRMED` and future-event) bookings.
- **FR-UI-06 (Admin Dashboard):** Role-gated page (visible/accessible to `ADMIN` only) providing forms/actions for creating events, updating events, deleting events, and adding seats, with clear feedback on validation/duplicate-code errors.
- **FR-UI-07 (Responsiveness & Accessibility):** Semantic HTML landmarks, keyboard-accessible controls, visible focus states, WCAG AA contrast, paired status labels/icons (never color-only), and responsive mobile/tablet/desktop layouts.

---
[ ] Reviewed
