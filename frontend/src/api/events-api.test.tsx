import { describe, expect, it, vi } from 'vitest';
import { getEvent, listEvents, searchEvents, type EventRecord } from './events-api';

const event: EventRecord = {
  id: 'event-1',
  eventCode: 'JAZZ-2026',
  name: 'Summer Jazz Night',
  venue: 'Grand Symphony Hall',
  category: 'CONCERT',
  eventDateTime: '2026-12-25T19:00:00.000Z',
  ticketPrice: 75.5,
  availableSeats: 100,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function response(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe('event API', () => {
  it('loads upcoming events with the backend pagination contract', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        response({ events: [event], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listEvents({ page: 1, limit: 20 })).resolves.toEqual(
      expect.objectContaining({ events: [event] }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events?page=1&limit=20',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('translates search filters and pagination into query parameters', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        response({ events: [], pagination: { page: 2, limit: 10, total: 0, totalPages: 0 } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await searchEvents({
      name: 'Jazz night',
      venue: 'Grand Hall',
      category: 'CONCERT',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      minPrice: 25,
      maxPrice: 100,
      page: 2,
      limit: 10,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/search?name=Jazz+night&venue=Grand+Hall&category=CONCERT&startDate=2026-12-01&endDate=2026-12-31&minPrice=25&maxPrice=100&page=2&limit=10',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('loads one public event by UUID', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ event }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getEvent('event-1')).resolves.toEqual({ event });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/event-1',
      expect.objectContaining({ credentials: 'include' }),
    );
  });
});
