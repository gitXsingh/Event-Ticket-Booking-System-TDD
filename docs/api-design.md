# API Design

## 1. General Conventions

- **Base URL:** `/api`
- **Content-Type:** `application/json`
- **Authentication:** JWT session cookie (`Secure`, `HttpOnly`, `SameSite=Lax`); state-changing requests also send `X-CSRF-Token`.
- **Timestamps:** ISO-8601 UTC strings (e.g., `"2026-12-20T18:30:00.000Z"`).
- **Monetary Values:** Numeric values rounded/validated to 2 decimal places (returned consistently as numbers or fixed-decimal strings—standardized as `number` rounded to 2 decimal places in JSON responses while stored as `DECIMAL(10,2)` in PostgreSQL; see [technical-decisions.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/technical-decisions.md)).
- **UUID Params:** All `:id` route parameters validated as UUID v4 (`400 Bad Request` if malformed).

### Consistent Error Response Shape
All error responses (`4xx` / `5xx`) use one standardized envelope:
```json
{
  "error": {
    "code": "CONFLICT",
    "message": "Event code EVT-101 already exists.",
    "details": []
  }
}
```
- `400 Bad Request` (`VALIDATION_ERROR`): Zod validation failures (`details` lists `{ field, message }`).
- `401 Unauthorized` (`UNAUTHORIZED`): Missing/invalid/expired JWT or invalid login credentials.
- `403 Forbidden` (`FORBIDDEN`): Authenticated user lacks required role (`ADMIN`) or resource ownership.
- `404 Not Found` (`NOT_FOUND`): Target event, booking, or route does not exist.
- `409 Conflict` (`CONFLICT`): Duplicate email/event code, insufficient seats, past-event action, double cancellation, or event deletion blocked by existing bookings.
- `500 Internal Server Error` (`INTERNAL_ERROR`): Unexpected unhandled error (generic message in production).

---

## 2. Endpoint Inventory

| Method | Path | Auth | Role | Purpose | Success Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Any | DB health check | `200` |
| `POST` | `/api/auth/register` | Public | Any | Register new `USER` account | `201` |
| `POST` | `/api/auth/login` | Public | Any | Authenticate and issue JWT | `200` |
| `GET` | `/api/auth/me` | Required | `USER` / `ADMIN` | Restore the verified session identity | `200` |
| `POST` | `/api/events` | Required | `ADMIN` | Create event | `201` |
| `GET` | `/api/events` | Public | Any | List upcoming events | `200` |
| `GET` | `/api/events/search` | Public | Any | Search & filter events | `200` |
| `GET` | `/api/events/:id` | Public | Any | Fetch individual event details for direct `/events/:id/book` reloads | `200` |
| `PUT` | `/api/events/:id` | Required | `ADMIN` | Update event | `200` |
| `DELETE` | `/api/events/:id` | Required | `ADMIN` | Delete event | `200` |
| `POST` | `/api/events/:id/add-seats` | Required | `ADMIN` | Add seats to event | `200` |
| `POST` | `/api/events/:id/book` | Required | `USER` / `ADMIN` | Book tickets atomically | `201` |
| `GET` | `/api/bookings/me` | Required | `USER` / `ADMIN` | View own booking history | `200` |
| `POST` | `/api/bookings/:id/cancel` | Required | Owner | Cancel own eligible booking | `200` |

---

## 3. Endpoint Contracts

### `POST /api/auth/register`
- **Request:**
  ```json
  {
    "name": "Anmol Singh",
    "email": "anmol@example.com",
    "password": "StrongPassword123!"
  }
  ```
  - Validation: `name` (2–120 chars), `email` (valid email, trimmed & lowercased), `password` (min 8 chars). Client-supplied `role` is rejected/stripped.
- **Success (`201 Created`):**
  ```json
  {
    "user": {
      "id": "uuid",
      "name": "Anmol Singh",
      "email": "anmol@example.com",
      "role": "USER",
      "createdAt": "2026-12-11T15:00:00.000Z"
    }
  }
  ```
  The response sets the `Secure`, `HttpOnly`, `SameSite=Lax` session cookie and a readable CSRF cookie; the JWT is not returned in JSON.
- **Errors:** `400 VALIDATION_ERROR`, `409 CONFLICT` (email already registered).

### `POST /api/auth/login`
- **Request:**
  ```json
  {
    "email": "anmol@example.com",
    "password": "StrongPassword123!"
  }
  ```
- **Success (`200 OK`):**
  ```json
  {
    "user": {
      "id": "uuid",
      "name": "Anmol Singh",
      "email": "anmol@example.com",
      "role": "USER"
    }
  }
  ```
  The response sets a new `Secure`, `HttpOnly`, `SameSite=Lax` session cookie. The JWT is never
  returned in JSON. The request must include the CSRF cookie value in `X-CSRF-Token`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (`"Invalid email or password"`).

### `POST /api/auth/logout`
- **Authentication:** Requires a valid session cookie and the CSRF cookie value in `X-CSRF-Token`.
- **Success (`200 OK`):** Returns `{ "message": "Logged out successfully." }` and clears the
  `Secure`, `HttpOnly`, `SameSite=Lax`, path `/` session cookie.
- **Invalid sessions:** The session cookie is cleared when present, while invalid or expired tokens
  still receive the generic `401 UNAUTHORIZED` response.
- **Errors:** `401 UNAUTHORIZED`, `403 CSRF_INVALID`.

### `GET /api/auth/me` (Authenticated)
- **Authentication:** Requires a valid session cookie. This read-only endpoint does not require CSRF.
- **Identity:** Returns only the verified JWT identity; headers, query parameters, and request bodies are ignored.
- **Success (`200 OK`):** Returns `{ "user": { "id": "uuid", "email": "user@example.com", "role": "USER" } }`.
- **Errors:** `401 UNAUTHORIZED` for missing, malformed, expired, incorrectly signed, or invalid-claim tokens.

### `POST /api/events` (`ADMIN` only)
- **Request:**
  ```json
  {
    "eventCode": "CON-2026-01",
    "name": "Summer Jazz Night",
    "venue": "Grand Symphony Hall",
    "category": "CONCERT",
    "eventDateTime": "2026-12-25T19:00:00.000Z",
    "ticketPrice": 75.50,
    "availableSeats": 100
  }
  ```
  - Validation: `eventCode` (non-empty 2–64 chars, trimmed uppercase), `category` in `["CONCERT", "CONFERENCE", "SPORTS", "THEATRE"]`, `eventDateTime` valid future ISO date, `ticketPrice >= 0` with at most two decimal places, `availableSeats` positive whole number (`>= 1`).
- **Success (`201 Created`):** Returns `{ "event": { ... } }`.
- **Errors:** `400 VALIDATION_ERROR`, `401`, `403`, `409 CONFLICT` (duplicate `eventCode`).

### `GET /api/events`
- **Query Params:** Optional `page` (default `1`, minimum `1`) and `limit` (default `20`, range `1–100`).
- **Behavior:** Returns upcoming events only (`eventDateTime > now`), sorted by `eventDateTime ASC` and then
  `id ASC` for deterministic pagination.
- **Success (`200 OK`):**
  ```json
  {
    "events": [
      {
        "id": "uuid",
        "eventCode": "CON-2026-01",
        "name": "Summer Jazz Night",
        "venue": "Grand Symphony Hall",
        "category": "CONCERT",
        "eventDateTime": "2026-12-25T19:00:00.000Z",
        "ticketPrice": 75.5,
        "availableSeats": 100
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR` for invalid pagination values.

### `GET /api/events/:id`
- **Authentication:** Public.
- **Success (`200 OK`):** Returns `{ "event": { ... } }` using the public event representation above.
- **Errors:** `400 VALIDATION_ERROR` for an invalid UUID, `404 NOT_FOUND` when the event does not exist.

### `GET /api/events/search`
- **Query Params (all optional):**
  - `name` (string, case-insensitive substring)
  - `venue` (string, case-insensitive substring)
  - `category` (`CONCERT | CONFERENCE | SPORTS | THEATRE`)
  - `startDate` (ISO date/datetime, `>=`)
  - `endDate` (ISO date/datetime, `<=`)
  - `minPrice` (number `>= 0`)
  - `maxPrice` (number `>= 0`)
  - `page` (positive integer, default `1`)
  - `limit` (integer `1–100`, default `20`)
- **Validation:** Reject invalid `category`, negative or over-precision prices, `minPrice > maxPrice`, invalid date formats, `startDate > endDate`, or invalid pagination with `400`.
- **Success (`200 OK`):** Returns the same event and pagination structure as `GET /api/events`.
  Results are upcoming by default; providing either date bound uses the explicit date window and may
  include past events, as clarified in [technical-decisions.md](file:///C:/Users/DELL/Desktop/Event-Ticket-Booking-System-TDD/docs/technical-decisions.md).

### `PUT /api/events/:id` (`ADMIN` only)
- **Request:** Updatable fields (`name`, `venue`, `category`, `eventDateTime`, `ticketPrice` — partial or full payload validated cleanly).
- **Immutable fields:** `eventCode` and `availableSeats` are not changed by this endpoint. Seat inventory
  changes use the dedicated `POST /api/events/:id/add-seats` endpoint.
- **Success (`200 OK`):** Returns `{ "event": { ... } }`.
- **Errors:** `400`, `401`, `403`, `404 NOT_FOUND`, `409 CONFLICT` (duplicate `eventCode`).

### `DELETE /api/events/:id` (`ADMIN` only)
- **Authentication:** Requires an authenticated `ADMIN` session and the CSRF cookie value in `X-CSRF-Token`.
- **Success (`200 OK`):** Returns `{ "message": "Event deleted successfully.", "id": "uuid" }`.
- **Deletion policy:** PostgreSQL referential integrity rejects deletion when any booking record exists,
  including cancelled bookings, preserving booking history without a check-then-delete race.
- **Errors:** `400` (invalid UUID), `401`, `403`, `404 NOT_FOUND`, `409 CONFLICT` (booking records exist).

### `POST /api/events/:id/add-seats` (`ADMIN` only)
- **Request:**
  ```json
  {
    "seats": 25
  }
  ```
  - Validation: `seats` positive whole number (`>= 1`).
- **Authentication:** Requires an authenticated `ADMIN` session and the CSRF cookie value in `X-CSRF-Token`.
- **Success (`200 OK`):** Returns `{ "event": { ...updatedEvent } }`.
- **Concurrency:** Seat inventory is incremented atomically in PostgreSQL, preventing lost updates.
- **Event timing:** Adding inventory is allowed for existing events, including events that have started;
  booking restrictions remain separate.
- **Errors:** `400`, `401`, `403`, `404 NOT_FOUND`.

### `POST /api/events/:id/book` (Authenticated)
- **Authentication and CSRF:** Requires an authenticated `USER` or `ADMIN` session and the CSRF cookie
  value in `X-CSRF-Token`. The authenticated identity is taken only from the verified session JWT.
- **Request:**
  ```json
  {
    "tickets": 2
  }
  ```
  - Validation: `tickets` integer `>= 1`.
- **Success (`201 Created`):**
  ```json
  {
    "booking": {
      "id": "uuid",
      "userId": "uuid",
      "eventId": "uuid",
      "tickets": 2,
      "totalPrice": 151.0,
      "status": "CONFIRMED",
      "bookedAt": "2026-12-11T15:10:00.000Z"
    },
    "remainingSeats": 98
  }
  ```
- **Pricing:** The server reads the event's current ticket price inside the booking transaction and stores the
  calculated total on the booking, so later event price changes do not change booking history.
- **Concurrency:** PostgreSQL conditionally decrements inventory only when enough seats remain, then creates the
  booking in the same transaction. Failed booking persistence rolls back the decrement; concurrent requests cannot
  oversell inventory.
- **Errors:** `400` (invalid `tickets` or event ID), `401`, `404` (event not found), `409 CONFLICT` (sold out /
  insufficient seats / past event).

### `GET /api/bookings/me` (Authenticated)
- **Authentication:** Requires an authenticated `USER` or `ADMIN` session. Ownership is always derived from
  the verified JWT; query parameters, request bodies, and headers cannot select another user.
- **Query:** Optional `page` (positive integer, default `1`) and `limit` (integer `1–100`, default `20`).
  Results include both `CONFIRMED` and `CANCELLED` bookings, ordered newest first with a stable booking-ID
  tie-breaker.
- **Success (`200 OK`):**
  ```json
  {
    "bookings": [
      {
        "id": "uuid",
        "tickets": 2,
        "totalPrice": 151.0,
        "status": "CONFIRMED",
        "bookedAt": "2026-12-11T15:10:00.000Z",
        "cancelledAt": null,
        "event": {
          "id": "uuid",
          "eventCode": "CON-2026-01",
          "name": "Summer Jazz Night",
          "venue": "Grand Symphony Hall",
          "category": "CONCERT",
          "eventDateTime": "2026-12-25T19:00:00.000Z",
          "ticketPrice": 75.5
        }
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
  ```
- **Empty pages:** Return `bookings: []` with the normal pagination metadata.
- **Errors:** `400 VALIDATION_ERROR` for invalid pagination and `401 UNAUTHORIZED`.

### `POST /api/bookings/:id/cancel` (Authenticated Owner)
- **Authentication and CSRF:** Requires an authenticated `USER` or `ADMIN` owner session and the CSRF cookie
  value in `X-CSRF-Token`. The booking owner is taken only from the verified JWT.
- **Request:** Empty body `{}` (no payload required).
- **Success (`200 OK`):**
  ```json
  {
    "booking": {
      "id": "uuid",
      "status": "CANCELLED",
      "cancelledAt": "2026-12-11T15:15:00.000Z",
      "tickets": 2,
      "totalPrice": 151.0
    },
    "restoredSeats": 2
  }
  ```
- **Concurrency:** The `CONFIRMED` to `CANCELLED` state transition and exact seat restoration run in one
  PostgreSQL transaction. A conditional state update ensures concurrent cancellation requests restore seats once.
- **Errors:** `400` (invalid UUID), `401`, `403` (CSRF failure), `404 NOT_FOUND` (missing or non-owned booking),
  `409 CONFLICT` (already cancelled or event already started).

---
[ ] Reviewed
