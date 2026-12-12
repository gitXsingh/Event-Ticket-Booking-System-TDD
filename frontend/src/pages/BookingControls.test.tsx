import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';
import { ApiError } from '../api/client';
import { BookingControl } from './EventPages';
import * as bookingApi from '../api/booking-api';
import * as eventsApi from '../api/events-api';
import type { EventRecord } from '../api/events-api';

const event: EventRecord = {
  id: 'event-1',
  eventCode: 'JAZZ-2026',
  name: 'Summer Jazz Night',
  venue: 'Grand Symphony Hall',
  category: 'CONCERT',
  eventDateTime: '2026-12-25T19:00:00.000Z',
  ticketPrice: 75.5,
  availableSeats: 5,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const userAuth: AuthContextValue = {
  user: { id: 'user-1', email: 'user@example.com', role: 'USER' },
  loading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

function renderControl(currentEvent = event, auth: AuthContextValue | null = userAuth) {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <BookingControl event={currentEvent} onAvailabilityChange={vi.fn()} />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('booking controls', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('validates quantity and confirms a successful booking after refreshing availability', async () => {
    vi.spyOn(bookingApi, 'bookEvent').mockResolvedValue({
      booking: {
        id: 'booking-1',
        userId: 'user-1',
        eventId: 'event-1',
        tickets: 2,
        totalPrice: 151,
        status: 'CONFIRMED',
        bookedAt: '2026-12-12T12:00:00.000Z',
      },
      remainingSeats: 3,
    });
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue({ event: { ...event, availableSeats: 3 } });
    renderControl();

    fireEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    fireEvent.change(screen.getByLabelText('Number of tickets'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Booking confirmed.'));
    expect(bookingApi.bookEvent).toHaveBeenCalledWith('event-1', 2);
    expect(eventsApi.getEvent).toHaveBeenCalledWith('event-1');
    expect(screen.getByText('Booking confirmed. 3 seats left.')).toBeVisible();
  });

  it('rejects zero, fractional, and malformed quantities before calling the API', async () => {
    const bookSpy = vi.spyOn(bookingApi, 'bookEvent');
    renderControl();
    fireEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    const quantity = screen.getByLabelText('Number of tickets');

    for (const value of ['0', '1.5', '']) {
      fireEvent.change(quantity, { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Enter a whole number of at least 1.',
      );
    }
    expect(bookSpy).not.toHaveBeenCalled();
  });

  it('prevents booking for sold-out and started events', () => {
    renderControl({ ...event, availableSeats: 0 });
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    cleanup();
    renderControl({ ...event, eventDateTime: '2020-01-01T00:00:00.000Z' });
    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled();
  });

  it('requires authentication before booking', () => {
    renderControl(event, { ...userAuth, user: null });
    expect(screen.getByRole('link', { name: 'Sign in to book' })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('button', { name: 'Book tickets' })).not.toBeInTheDocument();
  });

  it('disables the confirmation action while a booking is in progress', async () => {
    let resolveBooking:
      ((value: Awaited<ReturnType<typeof bookingApi.bookEvent>>) => void) | undefined;
    vi.spyOn(bookingApi, 'bookEvent').mockReturnValue(
      new Promise((resolve) => {
        resolveBooking = resolve;
      }),
    );
    renderControl();
    fireEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    fireEvent.change(screen.getByLabelText('Number of tickets'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Booking…' })).toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Booking…' }));
    expect(bookingApi.bookEvent).toHaveBeenCalledTimes(1);
    resolveBooking?.({
      booking: {
        id: 'booking-1',
        userId: 'user-1',
        eventId: 'event-1',
        tickets: 1,
        totalPrice: 75.5,
        status: 'CONFIRMED',
        bookedAt: '2026-12-12T12:00:00.000Z',
      },
      remainingSeats: 4,
    });
  });

  it('shows backend booking conflicts without exposing internal details', async () => {
    vi.spyOn(bookingApi, 'bookEvent').mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Not enough seats available.'),
    );
    renderControl();
    fireEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available.');
  });
});
