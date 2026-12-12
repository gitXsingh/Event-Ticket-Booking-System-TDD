# Database Design

## 1. Entity-Relationship Model

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : "places"
  EVENTS ||--o{ BOOKINGS : "receives"

  USERS {
    uuid id PK
    string name
    string email UK
    string password_hash
    enum role "USER | ADMIN"
    timestamptz created_at
    timestamptz updated_at
  }

  EVENTS {
    uuid id PK
    string event_code UK
    string name
    string venue
    enum category "CONCERT | CONFERENCE | SPORTS | THEATRE"
    timestamptz event_date_time
    decimal ticket_price "DECIMAL(10,2)"
    int available_seats "CHECK >= 0"
    timestamptz created_at
    timestamptz updated_at
  }

  BOOKINGS {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    int tickets "CHECK >= 1"
    decimal total_price "DECIMAL(10,2)"
    enum status "CONFIRMED | CANCELLED"
    timestamptz booked_at
    timestamptz cancelled_at "nullable"
  }
```

## 2. Table Definitions & Constraints

### `users`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, default `gen_random_uuid()` | Immutable surrogate key |
| `name` | `VARCHAR(120)` | `NOT NULL` | Display name |
| `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Normalized lowercase trimmed before write/lookup |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | `bcrypt` hash (never exposed in DTOs) |
| `role` | `Role` enum | `NOT NULL`, default `'USER'` | `'USER' \| 'ADMIN'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | UTC |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Auto-managed by Prisma |

### `events`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, default `gen_random_uuid()` | Immutable surrogate key |
| `event_code` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` | Normalized trimmed uppercase (e.g. `EVT-2026-01`); DB unique index guarantees uniqueness |
| `name` | `VARCHAR(200)` | `NOT NULL` | Event title |
| `venue` | `VARCHAR(200)` | `NOT NULL` | Venue name / location |
| `category` | `EventCategory` enum | `NOT NULL` | `'CONCERT' \| 'CONFERENCE' \| 'SPORTS' \| 'THEATRE'` |
| `event_date_time` | `TIMESTAMPTZ` | `NOT NULL` | Stored in UTC |
| `ticket_price` | `DECIMAL(10,2)` | `NOT NULL`, `CHECK (ticket_price >= 0)` | Exact fixed-point currency storage |
| `available_seats` | `INTEGER` | `NOT NULL`, `CHECK (available_seats >= 0)` | DB-level safety net preventing negative seats |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | UTC |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Auto-managed by Prisma |

### `bookings`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, default `gen_random_uuid()` | Immutable surrogate key |
| `user_id` | `UUID` | `NOT NULL`, `FOREIGN KEY -> users(id) ON DELETE RESTRICT` | Owner of booking |
| `event_id` | `UUID` | `NOT NULL`, `FOREIGN KEY -> events(id) ON DELETE RESTRICT` | Protects booking history if event delete is attempted |
| `tickets` | `INTEGER` | `NOT NULL`, `CHECK (tickets >= 1)` | Positive whole number |
| `total_price` | `DECIMAL(10,2)` | `NOT NULL`, `CHECK (total_price >= 0)` | Snapshot: `events.ticket_price * tickets` at booking time |
| `status` | `BookingStatus` enum | `NOT NULL`, default `'CONFIRMED'` | `'CONFIRMED' \| 'CANCELLED'` |
| `booked_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | Booking timestamp (UTC) |
| `cancelled_at` | `TIMESTAMPTZ` | `NULL` | Populated atomically on cancellation |

## 3. Indexes for Query Performance

| Table | Index | Purpose |
| :--- | :--- | :--- |
| `users` | `UNIQUE (email)` | Fast login lookup and duplicate registration prevention |
| `events` | `UNIQUE (event_code)` | Enforces `BR-EVT-01` at PostgreSQL level |
| `events` | `INDEX (event_date_time)` | Fast upcoming events query (`event_date_time > NOW() ORDER BY event_date_time ASC`) |
| `events` | `INDEX (category, event_date_time)` | Accelerates category + date range filters in `/api/events/search` |
| `bookings` | `INDEX (user_id, booked_at DESC)` | Fast `GET /api/bookings/me` history sorted newest-first |
| `bookings` | `INDEX (event_id, status)` | Fast check before `DELETE /api/events/:id` and active booking lookups |

## 4. Prisma Schema & Migration Strategy

- **Custom SQL `CHECK` constraints:** Prisma schema syntax (`schema.prisma`) does not emit SQL `CHECK` constraints automatically. During Slice 1 migration authoring (`prisma migrate dev --create-only`), append explicit `ALTER TABLE` statements to the SQL migration:
  ```sql
  ALTER TABLE "events" ADD CONSTRAINT "events_available_seats_non_negative" CHECK ("available_seats" >= 0);
  ALTER TABLE "events" ADD CONSTRAINT "events_ticket_price_non_negative" CHECK ("ticket_price" >= 0);
  ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tickets_positive" CHECK ("tickets" >= 1);
  ALTER TABLE "bookings" ADD CONSTRAINT "bookings_total_price_non_negative" CHECK ("total_price" >= 0);
  ```
- **Referential Integrity:** Using `ON DELETE RESTRICT` on `bookings.event_id` ensures PostgreSQL itself prevents accidental cascade deletion of booking history.

## 5. Concurrency Control & Transaction Mechanics

### Concurrent Booking Flow (`POST /api/events/:id/book`)
Inside `prisma.$transaction(async (tx) => { ... })`:
1. Acquire exclusive row lock on the target event:
   ```sql
   SELECT id, ticket_price, available_seats, event_date_time
   FROM events
   WHERE id = $1
   FOR UPDATE;
   ```
2. If no row returned → throw `NotFoundError` (`404`).
3. If `event_date_time <= NOW()` → throw `ConflictError` (`409`, event has already started).
4. If `available_seats < tickets` → throw `ConflictError` (`409`, insufficient seats).
5. Compute `totalPrice = Decimal(ticket_price).mul(tickets)`.
6. Decrement `available_seats` (`UPDATE events SET available_seats = available_seats - $tickets WHERE id = $1`) and insert the `Booking` row with `status = 'CONFIRMED'`.
7. Commit transaction. Any concurrent transaction waiting on `FOR UPDATE` immediately reads the updated `available_seats` (`1` remaining after a `4`-ticket booking on `5` seats) and fails cleanly with `409 Conflict`.

### Concurrent Cancellation Flow (`POST /api/bookings/:id/cancel`)
Inside `prisma.$transaction(async (tx) => { ... })`:
1. Lock the `Booking` row (`SELECT ... FROM bookings WHERE id = $1 FOR UPDATE`).
2. If missing → `404 Not Found`.
3. Verify `booking.user_id === authenticatedUserId`; otherwise throw `ForbiddenError` (`403`).
4. Lock the `Event` row (`SELECT id, event_date_time FROM events WHERE id = $1 FOR UPDATE`) or verify `event_date_time > NOW()`; if started → throw `ConflictError` (`409`).
5. Verify `booking.status === 'CONFIRMED'`; if `'CANCELLED'` → throw `ConflictError` (`409`, already cancelled).
6. Update `bookings` (`status = 'CANCELLED'`, `cancelled_at = NOW()`) and increment `events.available_seats` by `booking.tickets`.
7. Commit transaction. Because the row lock serializes simultaneous cancellations on the same `bookingId`, the second request sees `status = 'CANCELLED'` and aborts without restoring seats.

> **Deadlock Note:** To prevent deadlocks if a booking and cancellation or admin update overlap, transactions that lock both `bookings` and `events` can acquire `events` `FOR UPDATE` first (by looking up `event_id` non-locking or joining in a single lock order `events` → `bookings`) or keep `FOR UPDATE` strictly ordered `events` → `bookings` where both rows are locked.

---
[ ] Reviewed
