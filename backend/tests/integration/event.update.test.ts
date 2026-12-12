import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-update';
const eventId = '00000000-0000-4000-8000-000000000021';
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
  eventCode: 'UPD-2027-01',
  name: 'Original Event',
  venue: 'Original Venue',
  category: 'CONCERT' as const,
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: 50,
  availableSeats: 100,
};

describe('PUT /api/events/:id', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.create({ data: { ...eventInput, id: eventId } });
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  it('allows ADMIN to update editable fields and persists the changes', async () => {
    const csrf = 'update-csrf-token';
    const response = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({
        name: 'Updated Event',
        venue: 'Updated Venue',
        category: 'THEATRE',
        eventDateTime: '2027-06-01T19:00:00.000Z',
        ticketPrice: 125.5,
      })
      .expect(200);

    expect(response.body).toEqual({
      event: expect.objectContaining({
        id: eventId,
        eventCode: 'UPD-2027-01',
        name: 'Updated Event',
        venue: 'Updated Venue',
        category: 'THEATRE',
        ticketPrice: 125.5,
        availableSeats: 100,
      }),
    });
    const persisted = await database.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(persisted.eventCode).toBe('UPD-2027-01');
    expect(persisted.availableSeats).toBe(100);
    expect(persisted.name).toBe('Updated Event');
    expect(Number(persisted.ticketPrice)).toBe(125.5);
  });

  it('does not change immutable event code or seat inventory from the request body', async () => {
    const csrf = 'update-csrf-token';
    const response = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({ eventCode: 'FORGED-CODE', availableSeats: 999, name: 'Name Only' })
      .expect(200);

    expect(response.body.event).toMatchObject({
      eventCode: 'UPD-2027-01',
      availableSeats: 100,
      name: 'Name Only',
    });
  });

  it('rejects unauthenticated, non-admin, and csrf-invalid requests', async () => {
    await request(app).put(`/api/events/${eventId}`).send({ name: 'No Auth' }).expect(401);

    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', sessionCookie('USER'))
      .send({ name: 'Not Admin' })
      .expect(403);

    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', sessionCookie('ADMIN'))
      .send({ name: 'No CSRF' })
      .expect(403);
  });

  it('returns validation errors for invalid IDs and update data', async () => {
    const csrf = 'update-csrf-token';
    const cookies = [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')];
    const invalidId = await request(app)
      .put('/api/events/not-a-uuid')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Invalid ID' })
      .expect(400);
    expect(invalidId.body.error.code).toBe('VALIDATION_ERROR');

    const invalidData = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ ticketPrice: -1 })
      .expect(400);
    expect(invalidData.body.error.code).toBe('VALIDATION_ERROR');

    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ eventDateTime: '2020-01-01T00:00:00.000Z' })
      .expect(400);
  });

  it('returns 404 when the event does not exist', async () => {
    const csrf = 'update-csrf-token';
    const response = await request(app)
      .put('/api/events/00000000-0000-4000-8000-000000000099')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Missing Event' })
      .expect(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Event not found.', details: [] },
    });
  });
});
