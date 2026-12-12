import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';
import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-cancellation';
const bookingId = '00000000-0000-4000-8000-000000000201';
const otherBookingId = '00000000-0000-4000-8000-000000000202';
const cancelledBookingId = '00000000-0000-4000-8000-000000000204';
const eventId = '00000000-0000-4000-8000-000000000205';
const pastEventId = '00000000-0000-4000-8000-000000000206';
const userId = '00000000-0000-4000-8000-000000000207';
const otherUserId = '00000000-0000-4000-8000-000000000208';
const adminId = '00000000-0000-4000-8000-000000000209';
const database = new PrismaClient({
  datasources: {
    db: {
      url:
        process.env.TEST_DATABASE_URL ??
        'postgresql://event_ticket:event_ticket_dev_password@localhost:5432/event_ticket_test?schema=public',
    },
  },
});
const app = createApp({
  database,
  jwtSecret,
  eventRepository: new PrismaEventRepository(database),
  bookingRepository: new PrismaBookingRepository(database),
});

function sessionCookie(id: string, role: 'USER' | 'ADMIN' = 'USER') {
  const token = jwt.sign(
    { sub: id, email: `${role.toLowerCase()}-${id}@example.com`, role },
    jwtSecret,
    { algorithm: 'HS256', expiresIn: '1h' },
  );
  return `event_ticket_session=${token}`;
}

describe('POST /api/bookings/:id/cancel', () => {
  beforeAll(async () => database.$connect());

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.createMany({
      data: [
        {
          id: eventId,
          eventCode: 'CANCEL-205',
          name: 'Cancellable Event',
          venue: 'Cancellation Venue',
          category: 'CONCERT',
          eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
          ticketPrice: 25.5,
          availableSeats: 5,
        },
        {
          id: pastEventId,
          eventCode: 'CANCEL-206',
          name: 'Started Event',
          venue: 'Started Venue',
          category: 'CONFERENCE',
          eventDateTime: new Date('2020-01-01T19:00:00.000Z'),
          ticketPrice: 10,
          availableSeats: 5,
        },
      ],
    });
    await database.user.createMany({
      data: [
        {
          id: userId,
          name: 'Cancellation User',
          email: 'cancellation-user@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'USER',
        },
        {
          id: otherUserId,
          name: 'Other User',
          email: 'other-cancellation-user@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'USER',
        },
        {
          id: adminId,
          name: 'Cancellation Admin',
          email: 'cancellation-admin@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'ADMIN',
        },
      ],
    });
  });

  afterAll(async () => database.$disconnect());

  async function seedBooking(
    id: string,
    ownerId: string,
    targetEventId = eventId,
    tickets = 2,
    status: 'CONFIRMED' | 'CANCELLED' = 'CONFIRMED',
  ) {
    await database.event.update({
      where: { id: targetEventId },
      data: { availableSeats: { decrement: tickets } },
    });
    return database.booking.create({
      data: {
        id,
        userId: ownerId,
        eventId: targetEventId,
        tickets,
        totalPrice: targetEventId === eventId ? 25.5 * tickets : 10 * tickets,
        status,
        ...(status === 'CANCELLED' ? { cancelledAt: new Date() } : {}),
      },
    });
  }

  function cancellationRequest(id = bookingId, ownerId = userId, role: 'USER' | 'ADMIN' = 'USER') {
    const csrf = 'cancel-csrf-token';
    return request(app)
      .post(`/api/bookings/${id}/cancel`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie(ownerId, role)])
      .set('X-CSRF-Token', csrf);
  }

  it('cancels an owned multi-ticket booking, restores seats, and preserves price history', async () => {
    await seedBooking(bookingId, userId, eventId, 3);
    const response = await cancellationRequest().expect(200);

    expect(response.body).toEqual({
      booking: {
        id: bookingId,
        userId,
        eventId,
        tickets: 3,
        totalPrice: 76.5,
        status: 'CANCELLED',
        bookedAt: expect.any(String),
        cancelledAt: expect.any(String),
      },
      restoredSeats: 5,
    });
    await database.event.update({ where: { id: eventId }, data: { ticketPrice: 100 } });
    const persisted = await database.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(Number(persisted.totalPrice)).toBe(76.5);
    expect(persisted.status).toBe('CANCELLED');
    expect(persisted.cancelledAt).not.toBeNull();
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(5);
  });

  it('requires authentication and CSRF protection and allows ADMIN sessions', async () => {
    await request(app).post(`/api/bookings/${bookingId}/cancel`).expect(401);
    await seedBooking(bookingId, userId);
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Cookie', sessionCookie(userId))
      .expect(403);
    await database.booking.update({ where: { id: bookingId }, data: { userId: adminId } });
    await cancellationRequest(bookingId, adminId, 'ADMIN').expect(200);
  });

  it('rejects malformed, missing, and foreign booking identifiers without revealing ownership', async () => {
    await cancellationRequest('not-a-uuid').expect(400);
    await cancellationRequest('00000000-0000-4000-8000-000000000299').expect(404);
    await seedBooking(otherBookingId, otherUserId);
    const response = await cancellationRequest(otherBookingId).expect(404);
    expect(response.body.error.message).toBe('Booking not found.');
  });

  it('rejects already cancelled and already started bookings', async () => {
    await seedBooking(cancelledBookingId, userId, eventId, 2, 'CANCELLED');
    await cancellationRequest(cancelledBookingId).expect(409);
    await seedBooking(bookingId, userId, pastEventId, 2);
    await cancellationRequest(bookingId).expect(409);
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: pastEventId } })).availableSeats,
    ).toBe(3);
  });

  it('serializes concurrent cancellation requests so seats are restored once', async () => {
    await seedBooking(bookingId, userId, eventId, 2);
    const responses = await Promise.all([cancellationRequest(), cancellationRequest()]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const persisted = await database.booking.findUniqueOrThrow({ where: { id: bookingId } });
    const event = await database.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(persisted.status).toBe('CANCELLED');
    expect(event.availableSeats).toBe(5);
  });

  it('rolls back the state transition when restoring seats fails', async () => {
    await seedBooking(bookingId, userId, eventId, 2);
    await database.event.update({ where: { id: eventId }, data: { availableSeats: 2147483647 } });
    const response = await cancellationRequest().expect(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    const persisted = await database.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(persisted.status).toBe('CONFIRMED');
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(2147483647);
  });
});
