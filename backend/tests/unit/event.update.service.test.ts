import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { updateEvent } from '../../src/modules/events/event.service.js';
import type { EventRecord, EventRepository } from '../../src/modules/events/event.repository.js';

const event: EventRecord = {
  id: '00000000-0000-4000-8000-000000000001',
  eventCode: 'CON-2027-01',
  name: 'Updated Name',
  venue: 'Updated Venue',
  category: 'THEATRE',
  eventDateTime: new Date('2027-06-01T19:00:00.000Z'),
  ticketPrice: new Prisma.Decimal('125.50'),
  availableSeats: 100,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
  updatedAt: new Date('2026-12-02T00:00:00.000Z'),
};

describe('event update service', () => {
  it('updates through the repository and serializes the safe result', async () => {
    const repository: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn(),
      search: vi.fn(),
      findById: vi.fn(),
      update: vi.fn().mockResolvedValue(event),
      delete: vi.fn(),
      addSeats: vi.fn(),
    };
    const input = { name: 'Updated Name', ticketPrice: 125.5 };

    await expect(updateEvent(event.id, input, repository)).resolves.toEqual(
      expect.objectContaining({
        id: event.id,
        eventCode: 'CON-2027-01',
        ticketPrice: 125.5,
        availableSeats: 100,
      }),
    );
    expect(repository.update).toHaveBeenCalledWith(event.id, input);
  });
});
