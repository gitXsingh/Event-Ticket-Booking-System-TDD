import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-delete';
const eventId = '00000000-0000-4000-8000-000000000031';
const userId = '00000000-0000-4000-8000-000000000041';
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
});

function sessionCookie(role: 'USER' | 'ADMIN') {
  const token = jwt.sign(
    { sub: `${role.toLowerCase()}-id`, email: `${role.toLowerCase()}@example.com`, role },
    jwtSecret,
    { algorithm: 'HS256', expiresIn: '1h' },
  );
  return `event_ticket_session=${token}`;
}

const eventInput = {
  id: eventId,
  eventCode: 'DEL-2027-01',
  name: 'Deletable Event',
  venue: 'Deletion Venue',
  category: 'CONCERT' as const,
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: 50,
  availableSeats: 100,
};

describe('DELETE /api/events/:id', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.create({ data: eventInput });
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  it('allows an ADMIN to delete an event with no bookings', async () => {
    const csrf = 'delete-csrf-token';
    const response = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .expect(200);

    expect(response.body).toEqual({
      message: 'Event deleted successfully.',
      id: eventId,
    });
    await expect(database.event.findUnique({ where: { id: eventId } })).resolves.toBeNull();
  });

  it('returns 404 when deletion is repeated', async () => {
    const csrf = 'delete-csrf-token';
    const cookies = [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')];
    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .expect(200);

    const response = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .expect(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Event not found.', details: [] },
    });
  });

  it('rejects unauthenticated, non-admin, and csrf-invalid requests', async () => {
    await request(app).delete(`/api/events/${eventId}`).expect(401);

    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', sessionCookie('USER'))
      .expect(403);

    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', sessionCookie('ADMIN'))
      .expect(403);
  });

  it('returns 400 for an invalid event identifier', async () => {
    const csrf = 'delete-csrf-token';
    const response = await request(app)
      .delete('/api/events/not-a-uuid')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['CONFIRMED', null],
    ['CANCELLED', new Date('2027-01-02T00:00:00.000Z')],
  ])('rejects deletion when a %s booking record exists', async (status, cancelledAt) => {
    await database.user.create({
      data: {
        id: userId,
        name: 'Booking User',
        email: `${status.toLowerCase()}@example.com`,
        passwordHash: 'not-used-in-this-test',
      },
    });
    await database.booking.create({
      data: {
        userId,
        eventId,
        tickets: 2,
        totalPrice: 100,
        status: status as 'CONFIRMED' | 'CANCELLED',
        cancelledAt,
      },
    });

    const csrf = 'delete-csrf-token';
    const response = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .expect(409);

    expect(response.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'Event cannot be deleted because booking records exist.',
        details: [],
      },
    });
    await expect(database.event.findUnique({ where: { id: eventId } })).resolves.not.toBeNull();
  });

  it('is protected by the database foreign key when deletion is attempted directly', async () => {
    await database.user.create({
      data: {
        id: userId,
        name: 'Database User',
        email: 'database@example.com',
        passwordHash: 'not-used-in-this-test',
      },
    });
    await database.booking.create({
      data: { userId, eventId, tickets: 1, totalPrice: 50 },
    });

    await expect(database.event.delete({ where: { id: eventId } })).rejects.toMatchObject({
      code: 'P2003',
    });
    await expect(database.event.findUnique({ where: { id: eventId } })).resolves.not.toBeNull();
  });
});
