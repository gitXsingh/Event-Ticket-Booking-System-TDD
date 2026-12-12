import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-seats';
const eventId = '00000000-0000-4000-8000-000000000061';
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
  eventCode: 'SEAT-2027-01',
  name: 'Seat Event',
  venue: 'Seat Venue',
  category: 'CONCERT' as const,
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: 50,
  availableSeats: 100,
};

describe('POST /api/events/:id/add-seats', () => {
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

  it('allows ADMIN to add seats and persists the updated inventory', async () => {
    const csrf = 'add-seats-csrf-token';
    const response = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({ seats: 25 })
      .expect(200);

    expect(response.body.event).toEqual(
      expect.objectContaining({ id: eventId, availableSeats: 125, eventCode: 'SEAT-2027-01' }),
    );
    const persisted = await database.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(persisted.availableSeats).toBe(125);
    expect(persisted.name).toBe('Seat Event');
  });

  it('allows the documented inventory operation for an already-started event', async () => {
    await database.event.update({
      where: { id: eventId },
      data: { eventDateTime: new Date('2020-01-01T19:00:00.000Z') },
    });
    const csrf = 'add-seats-csrf-token';

    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({ seats: 1 })
      .expect(200);
    await expect(
      database.event.findUniqueOrThrow({ where: { id: eventId } }),
    ).resolves.toMatchObject({
      availableSeats: 101,
    });
  });

  it('rejects unauthenticated, non-admin, and csrf-invalid requests', async () => {
    await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 5 }).expect(401);

    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', sessionCookie('USER'))
      .send({ seats: 5 })
      .expect(403);

    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Cookie', sessionCookie('ADMIN'))
      .send({ seats: 5 })
      .expect(403);
  });

  it.each([{ seats: 0 }, { seats: -1 }, { seats: 1.5 }, {}, { seats: '5' }])(
    'returns 400 for invalid quantity %o',
    async (payload) => {
      const csrf = 'add-seats-csrf-token';
      const response = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
        .set('X-CSRF-Token', csrf)
        .send(payload)
        .expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('returns 400 for an invalid event identifier and 404 for a missing event', async () => {
    const csrf = 'add-seats-csrf-token';
    await request(app)
      .post('/api/events/not-a-uuid/add-seats')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({ seats: 5 })
      .expect(400);

    const response = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000099/add-seats')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({ seats: 5 })
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('serializes concurrent additions without lost updates', async () => {
    const csrf = 'add-seats-csrf-token';
    const additions = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
          .set('X-CSRF-Token', csrf)
          .send({ seats: 3 }),
      ),
    );

    expect(additions.every((response) => response.status === 200)).toBe(true);
    await expect(
      database.event.findUniqueOrThrow({ where: { id: eventId } }),
    ).resolves.toMatchObject({
      availableSeats: 130,
    });
  });
});
