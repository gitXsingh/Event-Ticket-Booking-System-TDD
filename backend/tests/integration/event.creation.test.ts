import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-events';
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

async function csrfToken() {
  return 'test-csrf-token';
}

function validEvent(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: 'CON-2026-01',
    name: 'Summer Jazz Night',
    venue: 'Grand Symphony Hall',
    category: 'CONCERT',
    eventDateTime: new Date(Date.now() + 86_400_000).toISOString(),
    ticketPrice: 75.5,
    availableSeats: 100,
    ...overrides,
  };
}

describe('POST /api/events', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  it('allows an authenticated ADMIN to create and persist an event', async () => {
    const csrf = await csrfToken();
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send(validEvent())
      .expect(201);

    expect(response.body).toEqual({
      event: {
        id: expect.any(String),
        eventCode: 'CON-2026-01',
        name: 'Summer Jazz Night',
        venue: 'Grand Symphony Hall',
        category: 'CONCERT',
        eventDateTime: expect.any(String),
        ticketPrice: 75.5,
        availableSeats: 100,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      },
    });
    expect(await database.event.count()).toBe(1);
  });

  it('rejects unauthenticated and non-admin creation attempts', async () => {
    const csrf = await csrfToken();
    await request(app)
      .post('/api/events')
      .set('Cookie', `event_ticket_csrf=${csrf}`)
      .set('X-CSRF-Token', csrf)
      .send(validEvent())
      .expect(401);

    await request(app)
      .post('/api/events')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('USER')])
      .set('X-CSRF-Token', csrf)
      .send(validEvent())
      .expect(403);
  });

  it('requires csrf protection for admin creation', async () => {
    await request(app)
      .post('/api/events')
      .set('Cookie', sessionCookie('ADMIN'))
      .send(validEvent())
      .expect(403);
  });

  it.each([
    ['invalid category', { category: 'FESTIVAL' }],
    ['past date', { eventDateTime: '2020-01-01T00:00:00.000Z' }],
    ['negative price', { ticketPrice: -1 }],
    ['fractional seats', { availableSeats: 1.5 }],
    ['zero seats', { availableSeats: 0 }],
  ])('returns 400 for %s', async (_scenario, override) => {
    const csrf = await csrfToken();
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')])
      .set('X-CSRF-Token', csrf)
      .send(validEvent(override))
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 409 for a duplicate normalized event code', async () => {
    const csrf = await csrfToken();
    const cookies = [`event_ticket_csrf=${csrf}`, sessionCookie('ADMIN')];
    await request(app)
      .post('/api/events')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send(validEvent())
      .expect(201);

    const response = await request(app)
      .post('/api/events')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send(validEvent({ eventCode: ' con-2026-01 ' }))
      .expect(409);
    expect(response.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'Event code already exists.',
        details: [],
      },
    });
  });
});
