import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as bookingApi from '../api/booking-api';
import * as eventsApi from '../api/events-api';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';
import { MyBookingsPage } from './MyBookingsPage';

const futureEvent = {
  id: 'event-1',
  eventCode: 'JAZZ-2026',
  name: 'Summer Jazz Night',
  venue: 'Grand Symphony Hall',
  category: 'CONCERT' as const,
  eventDateTime: '2026-12-25T19:00:00.000Z',
  ticketPrice: 75.5,
  availableSeats: 5,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const confirmedBooking = {
  id: 'booking-1',
  userId: 'user-1',
  eventId: 'event-1',
  tickets: 2,
  totalPrice: 151,
  status: 'CONFIRMED' as const,
  bookedAt: '2026-12-12T12:00:00.000Z',
  cancelledAt: null,
  event: futureEvent,
};

const cancelledBooking = {
  ...confirmedBooking,
  id: 'booking-2',
  status: 'CANCELLED' as const,
  cancelledAt: '2026-12-12T13:00:00.000Z',
};

const auth: AuthContextValue = {
  user: { id: 'user-1', email: 'user@example.com', role: 'USER' },
  loading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

function renderPage() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <MyBookingsPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('my bookings page', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders confirmed and cancelled bookings with event and price details', async () => {
    vi.spyOn(bookingApi, 'listMyBookings').mockResolvedValue({
      bookings: [confirmedBooking, cancelledBooking],
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Loading bookings');
    expect(await screen.findAllByRole('heading', { name: 'Summer Jazz Night' })).toHaveLength(2);
    expect(screen.getByText('CONFIRMED')).toBeVisible();
    expect(screen.getByText('CANCELLED')).toBeVisible();
    expect(screen.getAllByText('$151.00')).toHaveLength(2);
    expect(screen.getAllByText('2 tickets')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeVisible();
  });

  it('shows pagination, empty states, and API errors', async () => {
    vi.spyOn(bookingApi, 'listMyBookings').mockResolvedValueOnce({
      bookings: [],
      pagination: { page: 1, limit: 20, total: 21, totalPages: 2 },
    });
    renderPage();
    expect(await screen.findByText('No bookings yet.')).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeVisible();

    cleanup();
    vi.restoreAllMocks();
    vi.spyOn(bookingApi, 'listMyBookings').mockRejectedValue(new Error('Bookings unavailable'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Bookings unavailable');
  });

  it('confirms cancellation, prevents duplicate submits, and refreshes event availability', async () => {
    vi.spyOn(bookingApi, 'listMyBookings').mockResolvedValue({
      bookings: [confirmedBooking],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    const cancelSpy = vi.spyOn(bookingApi, 'cancelBooking').mockResolvedValue({
      booking: {
        ...confirmedBooking,
        status: 'CANCELLED',
        cancelledAt: '2026-12-12T14:00:00.000Z',
      },
      restoredSeats: 2,
    });
    const refreshSpy = vi.spyOn(eventsApi, 'getEvent').mockResolvedValue({
      event: { ...futureEvent, availableSeats: 7 },
    });
    renderPage();

    await screen.findByRole('button', { name: 'Cancel booking' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    expect(screen.getByText('Cancel this booking?')).toBeVisible();
    const confirm = screen.getByRole('button', { name: 'Confirm cancellation' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(screen.getByText('CANCELLED')).toBeVisible());
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(refreshSpy).toHaveBeenCalledWith('event-1');
    expect(screen.getByRole('status')).toHaveTextContent('Booking cancelled. 7 seats available.');
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('does not offer cancellation for cancelled or started bookings', async () => {
    vi.spyOn(bookingApi, 'listMyBookings').mockResolvedValue({
      bookings: [
        cancelledBooking,
        {
          ...confirmedBooking,
          id: 'booking-3',
          event: { ...futureEvent, eventDateTime: '2020-01-01T00:00:00.000Z' },
        },
      ],
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
    renderPage();
    await screen.findAllByText('CANCELLED');
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('shows cancellation backend errors and leaves the booking confirmed', async () => {
    vi.spyOn(bookingApi, 'listMyBookings').mockResolvedValue({
      bookings: [confirmedBooking],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.spyOn(bookingApi, 'cancelBooking').mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'This booking can no longer be cancelled.'),
    );
    renderPage();
    await screen.findByRole('button', { name: 'Cancel booking' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This booking can no longer be cancelled.',
    );
    expect(screen.getByText('CONFIRMED')).toBeVisible();
  });
});
