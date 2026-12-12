import { apiRequest } from './client';
import type { EventRecord, Pagination } from './events-api';

export type BookingRecord = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: string;
};

export type BookingResult = { booking: BookingRecord; remainingSeats: number };
export type BookingHistoryRecord = BookingRecord & {
  cancelledAt: string | null;
  event: EventRecord;
};
export type BookingHistoryPage = { bookings: BookingHistoryRecord[]; pagination: Pagination };

export function bookEvent(eventId: string, tickets: number) {
  return apiRequest<BookingResult>(`/events/${encodeURIComponent(eventId)}/book`, {
    method: 'POST',
    body: { tickets },
  });
}

export function listMyBookings({ page = 1, limit = 20 }: { page?: number; limit?: number } = {}) {
  return apiRequest<BookingHistoryPage>(`/bookings/me?page=${page}&limit=${limit}`);
}

export type CancellationResult = {
  booking: Partial<BookingHistoryRecord> & Pick<BookingRecord, 'id' | 'status'>;
  restoredSeats: number;
};

export function cancelBooking(bookingId: string) {
  return apiRequest<CancellationResult>(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body: {},
  });
}
