import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { searchEvents } from '../../src/modules/events/event.service.js';
import type { EventRecord, EventRepository } from '../../src/modules/events/event.repository.js';

const event: EventRecord = {
  id: '00000000-0000-4000-8000-000000000001',
  eventCode: 'CON-2027-01',
  name: 'Jazz Night',
  venue: 'Main Hall',
  category: 'CONCERT',
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: new Prisma.Decimal('50.00'),
  availableSeats: 50,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
  updatedAt: new Date('2026-12-01T00:00:00.000Z'),
};

describe('event search service', () => {
  it('passes filters and pagination to the repository and serializes the result', async () => {
    const repository: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn(),
      search: vi.fn().mockResolvedValue({ events: [event], total: 1 }),
      findById: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      addSeats: vi.fn(),
    };
    const input = {
      name: 'jazz',
      venue: 'hall',
      category: 'CONCERT' as const,
      startDate: new Date('2027-01-01T00:00:00.000Z'),
      endDate: new Date('2027-01-31T23:59:59.000Z'),
      minPrice: 10,
      maxPrice: 100,
      page: 2,
      limit: 5,
      now: new Date('2026-12-01T00:00:00.000Z'),
    };

    await expect(searchEvents(repository, input, input.now)).resolves.toEqual({
      events: [expect.objectContaining({ eventCode: 'CON-2027-01', ticketPrice: 50 })],
      pagination: { page: 2, limit: 5, total: 1, totalPages: 1 },
    });
    expect(repository.search).toHaveBeenCalledWith({
      name: input.name,
      venue: input.venue,
      category: input.category,
      startDate: input.startDate,
      endDate: input.endDate,
      minPrice: input.minPrice,
      maxPrice: input.maxPrice,
      skip: 5,
      take: 5,
      now: input.now,
    });
  });
});
