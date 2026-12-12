import { describe, expect, it, vi } from 'vitest';
import { bookEvent, cancelBooking, listMyBookings } from './booking-api';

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

  it('loads the authenticated user booking history with pagination', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        response(
          { bookings: [], pagination: { page: 2, limit: 10, total: 0, totalPages: 0 } },
          200,
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listMyBookings({ page: 2, limit: 10 })).resolves.toMatchObject({
      pagination: { page: 2, limit: 10 },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/me?page=2&limit=10',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('cancels a booking through the authenticated csrf-protected contract', async () => {
    document.cookie = 'event_ticket_csrf=csrf-cancel';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ csrfToken: 'csrf-cancel' }, 200))
      .mockResolvedValueOnce(
        response({ booking: { id: 'booking-1', status: 'CANCELLED' }, restoredSeats: 2 }, 200),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(cancelBooking('booking-1')).resolves.toMatchObject({ restoredSeats: 2 });
    const [, request] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(request).toMatchObject({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({}),
    });
    expect((request.headers as Headers).get('X-CSRF-Token')).toBe('csrf-cancel');
  });
});
