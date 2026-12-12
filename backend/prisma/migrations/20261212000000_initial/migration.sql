CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "EventCategory" AS ENUM ('CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE');
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(120) NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'USER',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "event_code" VARCHAR(64) NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "venue" VARCHAR(200) NOT NULL,
  "category" "EventCategory" NOT NULL,
  "event_date_time" TIMESTAMPTZ(3) NOT NULL,
  "ticket_price" DECIMAL(10,2) NOT NULL,
  "available_seats" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "events_ticket_price_non_negative" CHECK ("ticket_price" >= 0),
  CONSTRAINT "events_available_seats_non_negative" CHECK ("available_seats" >= 0)
);

CREATE TABLE "bookings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "tickets" INTEGER NOT NULL,
  "total_price" DECIMAL(10,2) NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
  "booked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cancelled_at" TIMESTAMPTZ(3),
  CONSTRAINT "bookings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "bookings_tickets_positive" CHECK ("tickets" >= 1),
  CONSTRAINT "bookings_total_price_non_negative" CHECK ("total_price" >= 0),
  CONSTRAINT "bookings_cancelled_at_consistent" CHECK (
    ("status" = 'CANCELLED' AND "cancelled_at" IS NOT NULL)
    OR ("status" = 'CONFIRMED' AND "cancelled_at" IS NULL)
  )
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "events_event_code_key" ON "events"("event_code");
CREATE INDEX "events_event_date_time_idx" ON "events"("event_date_time");
CREATE INDEX "events_category_event_date_time_idx" ON "events"("category", "event_date_time");
CREATE INDEX "bookings_user_id_booked_at_idx" ON "bookings"("user_id", "booked_at");
CREATE INDEX "bookings_event_id_status_idx" ON "bookings"("event_id", "status");

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_event_id_fkey"
  FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

