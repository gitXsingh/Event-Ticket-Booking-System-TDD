import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';
import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-history';
const eventOneId = '00000000-0000-4000-8000-000000000101';
const eventTwoId = '00000000-0000-4000-8000-000000000102';
const firstUserId = '00000000-0000-4000-8000-000000000103';
const secondUserId = '00000000-0000-4000-8000-000000000104';
const adminId = '00000000-0000-4000-8000-000000000105';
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

function sessionCookie(userId: string, role: 'USER' | 'ADMIN' = 'USER') {
  const token = jwt.sign(
    { sub: userId, email: `${role.toLowerCase()}-${userId}@example.com`, role },
    jwtSecret,
    { algorithm: 'HS256', expiresIn: '1h' },
  );
  return `event_ticket_session=${token}`;
}

describe('GET /api/bookings/me', () => {
  beforeAll(async () => database.$connect());

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.createMany({
      data: [
        {
          id: eventOneId,
          eventCode: 'HISTORY-101',
          name: 'First History Event',
          venue: 'First Venue',
          category: 'CONCERT',
          eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
          ticketPrice: 25.5,
          availableSeats: 10,
        },
        {
          id: eventTwoId,
          eventCode: 'HISTORY-102',
          name: 'Second History Event',
          venue: 'Second Venue',
          category: 'CONFERENCE',
          eventDateTime: new Date('2027-02-01T19:00:00.000Z'),
          ticketPrice: 40,
          availableSeats: 10,
        },
      ],
    });
    await database.user.createMany({
      data: [
        {
          id: firstUserId,
          name: 'First User',
          email: 'history-first@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'USER',
        },
        {
          id: secondUserId,
          name: 'Second User',
          email: 'history-second@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'USER',
        },
        {
          id: adminId,
          name: 'History Admin',
          email: 'history-admin@example.com',
          passwordHash: await bcrypt.hash('Password123!', 4),
          role: 'ADMIN',
        },
      ],
    });
  });

  afterAll(async () => database.$disconnect());

  async function createBooking(userId: string, eventId: string, tickets: number) {
    await database.event.update({
      where: { id: eventId },
      data: { availableSeats: { decrement: tickets } },
    });
    return database.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice: eventId === eventOneId ? 25.5 * tickets : 40 * tickets,
        status: 'CONFIRMED',
        bookedAt: new Date(),
      },
    });
  }

  function historyRequest(userId: string, role: 'USER' | 'ADMIN' = 'USER') {
    return request(app).get('/api/bookings/me').set('Cookie', sessionCookie(userId, role));
  }

  it('returns only the authenticated user bookings with event details and newest-first ordering', async () => {
    const older = await createBooking(firstUserId, eventOneId, 1);
    const newer = await createBooking(firstUserId, eventTwoId, 2);
    await createBooking(secondUserId, eventOneId, 1);
    await database.booking.update({
      where: { id: older.id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });

    const response = await historyRequest(firstUserId).expect(200);
    expect(response.body.pagination).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
    expect(response.body.bookings.map((booking: { id: string }) => booking.id)).toEqual([
      newer.id,
      older.id,
    ]);
    expect(response.body.bookings[0]).toMatchObject({
      userId: firstUserId,
      eventId: eventTwoId,
      tickets: 2,
      totalPrice: 80,
      status: 'CONFIRMED',
      event: { id: eventTwoId, name: 'Second History Event', ticketPrice: 40 },
    });
    expect(response.body.bookings[1].status).toBe('CANCELLED');
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('supports pagination and returns an empty page consistently', async () => {
    await createBooking(firstUserId, eventOneId, 1);
    await createBooking(firstUserId, eventTwoId, 1);

    await historyRequest(firstUserId)
      .query({ page: 2, limit: 1 })
      .expect(200)
      .then((response) => {
        expect(response.body.bookings).toHaveLength(1);
        expect(response.body.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
      });
    await historyRequest(firstUserId)
      .query({ page: 3, limit: 1 })
      .expect(200)
      .then((response) => {
        expect(response.body.bookings).toEqual([]);
        expect(response.body.pagination.totalPages).toBe(2);
      });
  });

  it.each([
    { page: 0 },
    { page: -1 },
    { page: 1.5 },
    { limit: 0 },
    { limit: 101 },
    { limit: 'many' },
  ])('rejects invalid pagination query: %o', async (query) => {
    await historyRequest(firstUserId).query(query).expect(400);
  });

  it('rejects unauthenticated requests and allows both USER and ADMIN sessions', async () => {
    await request(app).get('/api/bookings/me').expect(401);
    await createBooking(firstUserId, eventOneId, 1);
    await historyRequest(firstUserId, 'USER').expect(200);
    await historyRequest(adminId, 'ADMIN').expect(200);
  });

  it('ignores forged ownership values and preserves the booking-time price', async () => {
    const booking = await createBooking(firstUserId, eventOneId, 2);
    await database.event.update({ where: { id: eventOneId }, data: { ticketPrice: 100 } });

    const response = await historyRequest(firstUserId)
      .set('X-User-Id', secondUserId)
      .query({ userId: secondUserId })
      .send({ userId: secondUserId })
      .expect(200);
    expect(response.body.bookings).toHaveLength(1);
    expect(response.body.bookings[0]).toMatchObject({
      id: booking.id,
      userId: firstUserId,
      totalPrice: 51,
      event: { ticketPrice: 100 },
    });
  });
});
