import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';
import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-booking';
const eventId = '00000000-0000-4000-8000-000000000081';
const userOneId = '00000000-0000-4000-8000-000000000082';
const userTwoId = '00000000-0000-4000-8000-000000000083';
const adminId = '00000000-0000-4000-8000-000000000084';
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
  secureCookies: true,
  eventRepository: new PrismaEventRepository(database),
  bookingRepository: new PrismaBookingRepository(database),
});

function sessionCookie(userId: string, role: 'USER' | 'ADMIN' = 'USER') {
  const token = jwt.sign(
    { sub: userId, email: `${role.toLowerCase()}-${userId}@example.com`, role },
    jwtSecret,
    { algorithm: 'HS256', expiresIn: '1h' },
  );
  return `event_ticket_session=${token}`;
}

const eventInput = {
  id: eventId,
  eventCode: 'BOOK-2027-01',
  name: 'Bookable Event',
  venue: 'Booking Venue',
  category: 'CONCERT' as const,
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: 25.5,
  availableSeats: 5,
};

describe('POST /api/events/:id/book', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.create({ data: eventInput });
    await database.user.createMany({
      data: [
        {
          id: userOneId,
          name: 'User One',
          email: 'book-user-one@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'USER',
        },
        {
          id: userTwoId,
          name: 'User Two',
          email: 'book-user-two@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'USER',
        },
        {
          id: adminId,
          name: 'Admin',
          email: 'book-admin@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'ADMIN',
        },
      ],
    });
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  function bookingRequest(userId = userOneId, role: 'USER' | 'ADMIN' = 'USER') {
    const csrf = 'booking-csrf-token';
    return request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie(userId, role)])
      .set('X-CSRF-Token', csrf);
  }

  it('creates a confirmed booking for USER and returns the booking-time total', async () => {
    const response = await bookingRequest().send({ tickets: 2 }).expect(201);

    expect(response.body).toEqual({
      booking: {
        id: expect.any(String),
        userId: userOneId,
        eventId,
        tickets: 2,
        totalPrice: 51,
        status: 'CONFIRMED',
        bookedAt: expect.any(String),
      },
      remainingSeats: 3,
    });
    const persisted = await database.booking.findFirstOrThrow({ where: { eventId } });
    expect(persisted.userId).toBe(userOneId);
    expect(Number(persisted.totalPrice)).toBe(51);
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(3);
  });

  it('allows ADMIN to book and ignores client-supplied identity and price fields', async () => {
    const response = await bookingRequest(adminId, 'ADMIN')
      .send({ tickets: 1, userId: userTwoId, totalPrice: 0, ticketPrice: 0 })
      .expect(201);
    expect(response.body.booking).toMatchObject({ userId: adminId, tickets: 1, totalPrice: 25.5 });
  });

  it.each([{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, {}, { tickets: '2' }])(
    'rejects invalid ticket quantity: %o',
    async (payload) => {
      const response = await bookingRequest().send(payload).expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('rejects unauthenticated and csrf-invalid requests', async () => {
    await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 }).expect(401);
    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Cookie', sessionCookie(userOneId))
      .send({ tickets: 1 })
      .expect(403);
  });

  it('returns 404 for a missing event and 400 for an invalid UUID', async () => {
    await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Cookie', ['event_ticket_csrf=booking-csrf-token', sessionCookie(userOneId)])
      .set('X-CSRF-Token', 'booking-csrf-token')
      .send({ tickets: 1 })
      .expect(400);
    const response = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000099/book')
      .set('Cookie', ['event_ticket_csrf=booking-csrf-token', sessionCookie(userOneId)])
      .set('X-CSRF-Token', 'booking-csrf-token')
      .send({ tickets: 1 })
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects past events and insufficient inventory without changing state', async () => {
    await database.event.update({
      where: { id: eventId },
      data: { eventDateTime: new Date('2020-01-01T19:00:00.000Z') },
    });
    await bookingRequest().send({ tickets: 1 }).expect(409);
    expect(await database.booking.count()).toBe(0);
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(5);

    await database.event.update({
      where: { id: eventId },
      data: { eventDateTime: new Date('2027-01-01T19:00:00.000Z') },
    });
    await bookingRequest().send({ tickets: 6 }).expect(409);
    expect(await database.booking.count()).toBe(0);
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(5);
  });

  it('preserves the booking-time price after an event price change', async () => {
    await bookingRequest().send({ tickets: 2 }).expect(201);
    await database.event.update({ where: { id: eventId }, data: { ticketPrice: 100 } });
    const persisted = await database.booking.findFirstOrThrow({ where: { eventId } });
    expect(Number(persisted.totalPrice)).toBe(51);
  });

  it('rolls back the seat decrement when booking persistence fails', async () => {
    const response = await bookingRequest('00000000-0000-4000-8000-000000000099')
      .send({ tickets: 2 })
      .expect(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(await database.booking.count()).toBe(0);
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(5);
  });

  it('serializes concurrent bookings without overselling', async () => {
    const responses = await Promise.all([
      bookingRequest(userOneId).send({ tickets: 4 }),
      bookingRequest(userTwoId).send({ tickets: 4 }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(
      (await database.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats,
    ).toBe(1);
    const bookings = await database.booking.findMany({ where: { eventId } });
    expect(bookings).toHaveLength(1);
    expect(bookings[0]?.tickets).toBe(4);
    expect(bookings[0]?.status).toBe('CONFIRMED');
  });
});
