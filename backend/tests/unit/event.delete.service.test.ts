import { describe, expect, it, vi } from 'vitest';
import { deleteEvent } from '../../src/modules/events/event.service.js';
import type { EventRepository } from '../../src/modules/events/event.repository.js';

describe('event deletion service', () => {
  it('deletes through the repository and returns the event identifier', async () => {
    const repository: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn(),
      search: vi.fn(),
      findById: vi.fn(),
      update: vi.fn(),
      delete: vi.fn().mockResolvedValue(undefined),
      addSeats: vi.fn(),
    };

    await expect(deleteEvent('00000000-0000-4000-8000-000000000001', repository)).resolves.toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      message: 'Event deleted successfully.',
    });
    expect(repository.delete).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
  });
});
