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
  jwtSecret: 'test-secret-that-is-long-enough-for-search',
  eventRepository: new PrismaEventRepository(database),
});

const events = [
  {
    id: '00000000-0000-4000-8000-000000000011',
    eventCode: 'SRCH-2027-01',
    name: 'Summer Jazz Night',
    venue: 'Grand Symphony Hall',
    category: 'CONCERT' as const,
    eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
    ticketPrice: 50,
    availableSeats: 50,
  },
  {
    id: '00000000-0000-4000-8000-000000000012',
    eventCode: 'SRCH-2027-02',
    name: 'Jazz Conference',
    venue: 'Grand Convention Center',
    category: 'CONFERENCE' as const,
    eventDateTime: new Date('2027-02-01T19:00:00.000Z'),
    ticketPrice: 100,
    availableSeats: 100,
  },
  {
    id: '00000000-0000-4000-8000-000000000013',
    eventCode: 'SRCH-2027-03',
    name: 'Stadium Finals',
    venue: 'Grand Stadium',
    category: 'SPORTS' as const,
    eventDateTime: new Date('2027-03-01T19:00:00.000Z'),
    ticketPrice: 0,
    availableSeats: 200,
  },
  {
    id: '00000000-0000-4000-8000-000000000014',
    eventCode: 'SRCH-2027-04',
    name: 'Theatre Gala',
    venue: 'City Theatre',
    category: 'THEATRE' as const,
    eventDateTime: new Date('2027-04-01T19:00:00.000Z'),
    ticketPrice: 75,
    availableSeats: 75,
  },
  {
    id: '00000000-0000-4000-8000-000000000015',
    eventCode: 'SRCH-2020-01',
    name: 'Past Jazz Night',
    venue: 'Old Hall',
    category: 'CONCERT' as const,
    eventDateTime: new Date('2020-01-01T19:00:00.000Z'),
    ticketPrice: 25,
    availableSeats: 25,
  },
];

describe('GET /api/events/search', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.event.createMany({ data: events });
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  it('searches event names case-insensitively and excludes past events by default', async () => {
    const response = await request(app).get('/api/events/search?name=JAZZ').expect(200);
    expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      'SRCH-2027-01',
      'SRCH-2027-02',
    ]);
    expect(response.body.pagination).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
  });

  it('filters by venue and category', async () => {
    await expect(request(app).get('/api/events/search?venue=GRAND')).resolves.toMatchObject({
      status: 200,
      body: { pagination: { total: 3 } },
    });
    const response = await request(app).get('/api/events/search?category=CONCERT').expect(200);
    expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      'SRCH-2027-01',
    ]);
  });

  it('filters inclusively by minimum and maximum ticket price', async () => {
    const response = await request(app)
      .get('/api/events/search?minPrice=50&maxPrice=100')
      .expect(200);
    expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      'SRCH-2027-01',
      'SRCH-2027-02',
      'SRCH-2027-04',
    ]);
  });

  it('allows an explicit date range to include past events', async () => {
    const response = await request(app)
      .get('/api/events/search?startDate=2019-01-01&endDate=2020-12-31')
      .expect(200);
    expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      'SRCH-2020-01',
    ]);
  });

  it('combines filters and paginates with deterministic ordering', async () => {
    const response = await request(app)
      .get('/api/events/search?venue=grand&minPrice=50&maxPrice=100&page=2&limit=1')
      .expect(200);
    expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      'SRCH-2027-02',
    ]);
    expect(response.body.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
  });

  it('returns an empty result consistently', async () => {
    const response = await request(app).get('/api/events/search?name=does-not-exist').expect(200);
    expect(response.body).toEqual({
      events: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it.each([
    'category=FESTIVAL',
    'startDate=not-a-date',
    'startDate=2027-12-31&endDate=2027-01-01',
    'minPrice=100&maxPrice=10',
    'minPrice=-1',
    'limit=101',
  ])('rejects invalid filters: %s', async (query) => {
    const response = await request(app).get(`/api/events/search?${query}`).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
