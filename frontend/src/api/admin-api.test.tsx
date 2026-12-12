import { afterEach, describe, expect, it, vi } from 'vitest';
import { addEventSeats, createEvent, deleteEvent, updateEvent } from './admin-api';

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

describe('admin event api adapters', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses the documented create, update, delete and add-seats contracts', async () => {
    document.cookie = 'event_ticket_csrf=csrf-admin';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/csrf')) return response({ csrfToken: 'csrf-admin' });
      return response({ event: { id: 'event-1' } });
    });

    await createEvent({
      eventCode: 'JAZZ-2027',
      name: 'Jazz Night',
      venue: 'Main Hall',
      category: 'CONCERT',
      eventDateTime: '2027-12-25T19:00:00.000Z',
      ticketPrice: 25,
      availableSeats: 100,
    });
    await updateEvent('event-1', { name: 'Updated Jazz' });
    await addEventSeats('event-1', 25);
    await deleteEvent('event-1');

    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/csrf',
      '/api/events',
      '/api/csrf',
      '/api/events/event-1',
      '/api/csrf',
      '/api/events/event-1/add-seats',
      '/api/csrf',
      '/api/events/event-1',
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[7][1]?.body))).toEqual({});
  });
});
