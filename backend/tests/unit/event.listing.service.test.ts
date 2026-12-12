import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { getEventById, listUpcomingEvents } from '../../src/modules/events/event.service.js';
import type { EventRecord, EventRepository } from '../../src/modules/events/event.repository.js';

const event: EventRecord = {
  id: '00000000-0000-4000-8000-000000000001',
  eventCode: 'CON-2026-01',
  name: 'Summer Jazz Night',
  venue: 'Grand Symphony Hall',
  category: 'CONCERT',
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: new Prisma.Decimal('75.50'),
  availableSeats: 100,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
  updatedAt: new Date('2026-12-01T00:00:00.000Z'),
};

describe('event listing services', () => {
  it('serializes paginated upcoming events with metadata', async () => {
    const repository: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn().mockResolvedValue({ events: [event], total: 3 }),
      search: vi.fn(),
      findById: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      addSeats: vi.fn(),
    };

    await expect(
      listUpcomingEvents(repository, {
        page: 2,
        limit: 2,
        now: new Date('2026-12-01T00:00:00.000Z'),
      }),
    ).resolves.toEqual({
      events: [expect.objectContaining({ id: event.id, ticketPrice: 75.5 })],
      pagination: { page: 2, limit: 2, total: 3, totalPages: 2 },
    });
    expect(repository.listUpcoming).toHaveBeenCalledWith({
      skip: 2,
      take: 2,
      now: new Date('2026-12-01T00:00:00.000Z'),
    });
  });

  it('returns a serialized event or null for detail lookup', async () => {
    const repository: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn(),
      search: vi.fn(),
      findById: vi.fn().mockResolvedValue(event),
      update: vi.fn(),
      delete: vi.fn(),
      addSeats: vi.fn(),
    };

    await expect(getEventById('00000000-0000-4000-8000-000000000001', repository)).resolves.toEqual(
      expect.objectContaining({ eventCode: 'CON-2026-01', ticketPrice: 75.5 }),
    );
    expect(repository.findById).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
  });
});
