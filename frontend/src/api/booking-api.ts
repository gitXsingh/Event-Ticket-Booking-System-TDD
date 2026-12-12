import { apiRequest } from './client';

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

export function bookEvent(eventId: string, tickets: number) {
  return apiRequest<BookingResult>(`/events/${encodeURIComponent(eventId)}/book`, {
    method: 'POST',
    body: { tickets },
  });
}
