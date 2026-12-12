# Local Development

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop with the Linux engine running

## PostgreSQL

The repository uses Docker Compose for reproducible development and test databases:

```powershell
docker compose up -d postgres
docker compose ps
docker compose exec postgres pg_isready -U event_ticket -d event_ticket_dev
```

The container creates two databases on first initialization:

- `event_ticket_dev` for local development
- `event_ticket_test` for integration tests

The database volume is named `event-ticket-postgres-data`. Initialization scripts run only when
the volume is created for the first time.

Prisma migrations are checked into `backend/prisma/migrations/`. Apply them after dependencies are
installed with `npm run db:deploy --workspace backend` for a reproducible database schema.

## Application setup

```powershell
Copy-Item backend/.env.example backend/.env
npm install
npm run prisma:generate --workspace backend
npm run db:migrate --workspace backend
```

Do not commit `.env` files. The committed `.env.example` files contain development-only placeholders.

## Authentication boundary

The approved authentication design uses a JWT in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie. The
browser does not receive the JWT in a JSON response or store it in local storage. State-changing
requests will use a synchronizer-token CSRF check: the server issues a readable CSRF cookie and the
frontend echoes that value in an `X-CSRF-Token` header. Production deployments must use HTTPS and
set the cookie `Secure` flag.

JWT authentication, role-authorization middleware, and the authenticated logout endpoint are available
for protected routes. Logout requires the same CSRF token used by other state-changing auth requests and
clears the session cookie using matching security attributes. CSRF token issuance and enforcement are
active for registration, login, and logout.

Frontend session restoration uses `GET /api/auth/me`. It validates the existing session cookie and returns
only the verified `id`, `email`, and `role`; it does not query PostgreSQL or require CSRF because it is read-only.

The frontend API client reads `VITE_API_BASE_URL` (defaulting to `/api`) and sends
`credentials: include` on every request. It obtains a CSRF token from `GET /api/csrf`, verifies the readable
`event_ticket_csrf` cookie, and sends the value as `X-CSRF-Token` on registration, login, logout, and other
state-changing requests. JWT values are never exposed to frontend code and are never stored in browser storage.
The frontend auth context restores the session on application start, exposes the verified user role for navigation
and route presentation, and leaves authorization enforcement to the backend middleware.

The public `/events` page uses `GET /api/events` for upcoming events and supports the backend `page`/`limit`
pagination contract. Its search form uses `GET /api/events/search` with the documented name, venue, category,
date-range, and ticket-price filters; clearing the form returns to the upcoming listing. `/events/:id` loads
public details from `GET /api/events/:id` and shows availability and started/upcoming status. These pages do not
perform booking actions.

Eligible authenticated users can book from event cards or event details by selecting a positive whole-number
quantity. The frontend sends `{ "tickets": N }` to `POST /api/events/:id/book`, displays the confirmation or
backend conflict/error message, prevents duplicate submissions while the request is pending, and reloads the
event afterward so availability stays current. Sold-out and started events are disabled; payment processing is
outside this slice.

Authenticated users can review booking history at `/my-tickets`, backed by `GET /api/bookings/me` with the
standard pagination parameters. Confirmed bookings can be cancelled before their event starts after an explicit
confirmation; the frontend calls `POST /api/bookings/:id/cancel`, keeps cancelled history visible, and refreshes
the related event availability. Ownership and cancellation eligibility remain backend-enforced.

The admin event-creation endpoint is available at `POST /api/events`. It requires an authenticated
`ADMIN` session and CSRF token, accepts a future event date, a non-negative ticket price with at most
two decimal places, and a positive whole-number seat count.

Public event browsing is available through `GET /api/events?page=1&limit=20` and
`GET /api/events/:id`. Listing responses include pagination metadata, exclude past events, and use
deterministic date/id ordering.

Public event search is available through `GET /api/events/search` with optional name, venue, category,
date-range, price-range, page, and limit filters. Search uses PostgreSQL filtering and keeps the same
pagination metadata and deterministic ordering; explicit date bounds may include past events.

Admin event details can be updated through `PUT /api/events/:id` with name, venue, category, future
date/time, and ticket price fields. Event codes and seat inventory remain immutable there; seat changes
belong to the dedicated add-seats endpoint.

Admin events without booking records can be deleted through `DELETE /api/events/:id`. PostgreSQL
foreign-key protection rejects deletion with `409 CONFLICT` when confirmed or cancelled booking history
exists; the endpoint requires the normal ADMIN session and CSRF token.

Seat inventory can be increased through `POST /api/events/:id/add-seats` with `{ "seats": N }`, where
`N` is a positive whole number. The update uses an atomic PostgreSQL increment and requires the normal
ADMIN session and CSRF token; it does not modify event details or booking records.

The protected `/admin` route provides the frontend event-management surface for administrators:
create events, edit editable details, add seats, and request deletion with explicit confirmation. The
backend remains authoritative for role checks, validation, duplicate event codes, and deletion conflicts
when booking history exists.

Authenticated users can book through `POST /api/events/:id/book` with `{ "tickets": N }`. The endpoint
requires the normal USER or ADMIN session and CSRF token. Inventory is conditionally decremented and the
confirmed booking is created in one PostgreSQL transaction, preserving the booking-time price and preventing
overselling under concurrent requests.

Booking history is available at `GET /api/bookings/me` for both USER and ADMIN sessions. It supports the
standard `page` and `limit` query parameters, includes confirmed and cancelled bookings with their related
public event details, and always scopes results to the verified session identity.

Booking owners can cancel before an event starts through `POST /api/bookings/:id/cancel` with the normal
CSRF token. Cancellation restores the exact ticket quantity transactionally; concurrent requests cannot
restore the same booking twice.

## Quality commands

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
```

Integration tests should run against `TEST_DATABASE_URL`, never the development database.

The Playwright suite uses the real frontend, backend, and PostgreSQL test database. It starts the
backend on port 3001 and the Vite frontend on port 5174, seeds isolated records through Prisma, and
cleans them up after each test:

```powershell
npm run test:e2e --workspace frontend
```

The Vite development proxy forwards `/api` requests to the backend. Override its target with
`VITE_DEV_API_PROXY_TARGET` when running the browser suite against a different backend host. Browser
coverage includes registration, session restoration, logout, protected routes, event discovery,
search/details, booking/cancellation, responsive navigation, and administrator event management.
