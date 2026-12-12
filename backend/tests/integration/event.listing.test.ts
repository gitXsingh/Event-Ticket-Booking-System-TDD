import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaEventRepository } from '../../src/modules/events/event.repository.js';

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
  jwtSecret: 'test-secret-that-is-long-enough-for-listing',
  eventRepository: new PrismaEventRepository(database),
});

const eventIds = {
  first: '00000000-0000-4000-8000-000000000001',
  second: '00000000-0000-4000-8000-000000000002',
  third: '00000000-0000-4000-8000-000000000003',
  fourth: '00000000-0000-4000-8000-000000000004',
};

describe('public event listing and details', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.createMany({
      data: [
        {
          id: eventIds.first,
          eventCode: 'CON-2026-01',
          name: 'First Future Event',
          venue: 'Venue A',
          category: 'CONCERT',
          eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
          ticketPrice: 10,
          availableSeats: 10,
        },
        {
          id: eventIds.second,
          eventCode: 'CON-2026-02',
          name: 'Second Future Event',
          venue: 'Venue B',
          category: 'CONFERENCE',
          eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
          ticketPrice: 20,
          availableSeats: 20,
        },
        {
          id: eventIds.third,
          eventCode: 'CON-2026-03',
          name: 'Third Future Event',
          venue: 'Venue C',
          category: 'SPORTS',
          eventDateTime: new Date('2027-01-02T19:00:00.000Z'),
          ticketPrice: 30,
          availableSeats: 30,
        },
        {
          id: eventIds.fourth,
          eventCode: 'CON-2020-01',
          name: 'Past Event',
          venue: 'Old Venue',
          category: 'THEATRE',
          eventDateTime: new Date('2020-01-01T19:00:00.000Z'),
          ticketPrice: 40,
          availableSeats: 40,
        },
      ],
    });
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  it('lists only upcoming events with deterministic ordering and pagination', async () => {
    const response = await request(app).get('/api/events?page=1&limit=2').expect(200);

    expect(response.body).toEqual({
      events: [
        expect.objectContaining({ id: eventIds.first, eventCode: 'CON-2026-01' }),
        expect.objectContaining({ id: eventIds.second, eventCode: 'CON-2026-02' }),
      ],
      pagination: { page: 1, limit: 2, total: 3, totalPages: 2 },
    });
  });

  it('returns the next page without including past events', async () => {
    const response = await request(app).get('/api/events?page=2&limit=2').expect(200);

    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0]).toMatchObject({
      id: eventIds.third,
      name: 'Third Future Event',
    });
  });

  it('returns an empty page with metadata when no events match the page', async () => {
    const response = await request(app).get('/api/events?page=5&limit=2').expect(200);

    expect(response.body).toEqual({
      events: [],
      pagination: { page: 5, limit: 2, total: 3, totalPages: 2 },
    });
  });

  it.each(['/api/events?page=0', '/api/events?limit=101', '/api/events?page=one'])(
    'rejects invalid pagination: %s',
    async (path) => {
      const response = await request(app).get(path).expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('returns a public event detail without authentication', async () => {
    const response = await request(app).get(`/api/events/${eventIds.first}`).expect(200);

    expect(response.body).toEqual({
      event: expect.objectContaining({
        id: eventIds.first,
        eventCode: 'CON-2026-01',
        ticketPrice: 10,
      }),
    });
    expect(response.body.event).not.toHaveProperty('passwordHash');
  });

  it('returns 404 for a valid but missing event identifier', async () => {
    const response = await request(app)
      .get('/api/events/00000000-0000-4000-8000-000000000099')
      .expect(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Event not found.', details: [] },
    });
  });

  it('returns 400 for an invalid event identifier', async () => {
    const response = await request(app).get('/api/events/not-a-uuid').expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
