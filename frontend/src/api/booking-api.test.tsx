import { describe, expect, it, vi } from 'vitest';
import { bookEvent } from './booking-api';

function response(body: unknown, status = 201) {
  return new Response(JSON.stringify(body), { status });
}

describe('booking API', () => {
  it('books the selected ticket quantity through the backend contract', async () => {
    document.cookie = 'event_ticket_csrf=csrf-booking';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ csrfToken: 'csrf-booking' }, 200))
      .mockResolvedValueOnce(
        response({
          booking: {
            id: 'booking-1',
            userId: 'user-1',
            eventId: 'event-1',
            tickets: 2,
            totalPrice: 151,
            status: 'CONFIRMED',
            bookedAt: '2026-12-12T12:00:00.000Z',
          },
          remainingSeats: 98,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(bookEvent('event-1', 2)).resolves.toMatchObject({ remainingSeats: 98 });
    const [, request] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(request).toMatchObject({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ tickets: 2 }),
    });
    expect((request.headers as Headers).get('X-CSRF-Token')).toBe('csrf-booking');
  });
});
