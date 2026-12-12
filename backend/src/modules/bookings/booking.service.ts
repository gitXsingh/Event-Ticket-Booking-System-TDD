import type { BookingRecord, BookingRepository, CreateBookingInput } from './booking.repository.js';

export function serializeBooking(booking: BookingRecord) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice.toString()),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
  };
}

export async function createBooking(input: CreateBookingInput, repository: BookingRepository) {
  const result = await repository.createConfirmedBooking(input);
  return { booking: serializeBooking(result.booking), remainingSeats: result.remainingSeats };
}
