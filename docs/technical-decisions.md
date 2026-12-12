# Technical Decisions, Assumptions & Unresolved Questions

## 1. Confirmed Technical Decisions

| ID | Topic | Decision | Rationale & Tradeoff |
| :--- | :--- | :--- | :--- |
| **TD-01** | **Workspace Layout** | Two-package repository (`backend/` and `frontend/`) with root documentation (`specs/`, `docs/`, `prompts/`, `README.md`). | Avoids complex monorepo build orchestration while keeping backend Express/Prisma and frontend Vite/React cleanly separated. |
| **TD-02** | **Input Validation** | `zod` schemas in `backend/src/modules/*/*.validation.ts` paired with `validate` middleware. | Type-safe runtime validation with zero duplication of TypeScript types and crisp field-level `400` error reporting. |
| **TD-03** | **Concurrency Mechanism** | PostgreSQL pessimistic row locking (`SELECT ... FOR UPDATE`) inside `prisma.$transaction`. | Directly satisfies the simultaneous 5-seat / two 4-ticket booking requirement and double-cancellation requirement with deterministic serialization and zero retry-loop ambiguity. |
| **TD-04** | **Event Deletion Policy (`BR-BOOK-03`)** | Reject `DELETE /api/events/:id` with `409 Conflict` when any `bookings` row references that event (`ON DELETE RESTRICT` in PostgreSQL). | Preserves historical booking integrity (`FR-HIST-01`, `BR-BOOK-02`) instead of deleting user purchase records. |
| **TD-05** | **Money Storage** | PostgreSQL `DECIMAL(10,2)` (`Prisma.Decimal`) for `ticket_price` and `total_price`; compute `totalPrice` with `Decimal.mul(tickets)` and serialize as 2-decimal number in JSON. | Eliminates IEEE-754 binary floating-point rounding bugs on ticket totals. |
| **TD-06** | **Time & Timezone Handling** | Store all `TIMESTAMPTZ` columns in UTC and evaluate `eventDateTime <= NOW()` in UTC inside DB/service logic. | Prevents local timezone drift between client, Node server, and PostgreSQL during booking/cancellation cutoffs. |
| **TD-07** | **Prisma 6 vs Prisma 7** | Pin a stable, Vitest/Express-compatible Prisma version (e.g., Prisma `6.x`) with `prisma migrate` + explicit SQL `CHECK` constraints. | Avoids bleeding-edge breaking adapter changes while supporting raw SQL `FOR UPDATE` and migration `CHECK` constraints cleanly. |
| **TD-08** | **Auth Token Transport** | JWT is stored in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie. State-changing requests use a readable CSRF cookie echoed in an `X-CSRF-Token` header. | Prevents JavaScript access to the session token while providing an explicit CSRF boundary for browser requests. |

## 2. Explicit Assumptions

- **ASM-01 (No Payment Gateway):** Ticket booking confirms immediately against seat availability; `totalPrice` is calculated and stored without external Stripe/PayPal payment capture.
- **ASM-02 (Whole-Booking Cancellation):** `POST /api/bookings/:id/cancel` cancels the entire booking record (`tickets` all returned), rather than partial ticket count cancellation.
- **ASM-03 (Single Currency):** Prices represent a single currency (e.g., USD `$`, formatted consistently in the frontend).
- **ASM-04 (Public Event Creation Window):** `POST /api/events` expects future `eventDateTime` (`> now`) in normal admin usage; tests requiring past-event scenarios can seed past timestamps directly in DB integration tests (or via explicit test helper).
- **ASM-05 (Search Default Scope):** `GET /api/events/search` defaults to upcoming events (`eventDateTime > now`) unless `startDate`/`endDate` filters explicitly specify a window, keeping search consistent with upcoming browsing.
- **ASM-06 (Admin Account Provisioning):** Because public `/api/auth/register` must never allow self-assigning `ADMIN`, initial admin accounts are created via a controlled database seed script (`prisma/seed.ts` / CLI bootstrap) using environment-configured credentials.

## 3. Unresolved Decisions for Developer Approval

Please review and confirm your preference on these items before Slice 1 begins:

1. **UD-01 — PostgreSQL Provisioning for Local Dev & Real-DB Tests:**
   - Local inspection showed `psql` is not on `PATH` and the Docker daemon was not running. How will we run the local PostgreSQL + test database instances?
   - *Options:* (A) Start Docker Desktop with a `docker-compose.yml` PostgreSQL service (Recommended for reproducible dev + test DBs), or (B) Connect to a locally installed PostgreSQL service once started/configured.
2. **UD-05 — AI Co-Author Trailer Format:**
   - What exact `Co-Authored-By:` line should we standardize in project rules for every AI-assisted commit (e.g., `Co-Authored-By: Antigravity <noreply@antigravity.google>`)?

### Resolved setup decisions

- Event deletion is rejected with `409 Conflict` when booking records exist; booking history is preserved.
- `availableSeats` is not editable through `PUT /api/events/:id`; seat additions use only `POST /api/events/:id/add-seats`.
- JWT authentication uses `Secure`, `HttpOnly`, `SameSite=Lax` cookies with an `X-CSRF-Token` synchronizer-token check for state-changing requests.
- `GET /api/events/:id` is included for individual event details and is registered after `GET /api/events/search`.

## 4. Delivery, Commit & AI Usage Baseline (Section 11 Readiness)

- **Fresh Git History:** Repo currently has zero commits; the first commit will be created only after your approval of these specifications.
- **Commit Standard:** Conventional Commits per vertical slice / green cycle, including the `Co-Authored-By` trailer and a concise summary of AI contribution in the commit body.
- **Prompts Archive & `My AI Usage`:** Complete original conversation histories will be archived under `prompts/` and summarized in `README.md` under **My AI Usage** prior to final delivery.

---
[ ] Reviewed
