import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { addSeats } from '../../src/modules/events/event.service.js';
import type { EventRecord, EventRepository } from '../../src/modules/events/event.repository.js';

const event: EventRecord = {
  id: '00000000-0000-4000-8000-000000000051',
  eventCode: 'SEAT-2027-01',
  name: 'Seat Event',
  venue: 'Seat Venue',
  category: 'CONCERT',
  eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
  ticketPrice: new Prisma.Decimal('50.00'),
  availableSeats: 105,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
  updatedAt: new Date('2026-12-01T00:00:00.000Z'),
};

describe('add seats service', () => {
  it('increments seats through the repository and serializes the updated event', async () => {
    const repository: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn(),
      search: vi.fn(),
      findById: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      addSeats: vi.fn().mockResolvedValue(event),
    };

    await expect(addSeats(event.id, 5, repository)).resolves.toEqual(
      expect.objectContaining({ id: event.id, availableSeats: 105 }),
    );
    expect(repository.addSeats).toHaveBeenCalledWith(event.id, 5);
  });
});
