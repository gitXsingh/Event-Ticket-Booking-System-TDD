import type { BookingRecord, BookingRepository, CreateBookingInput } from './booking.repository.js';
import type { BookingHistoryQuery } from './booking.validation.js';
import { serializeEvent } from '../events/event.service.js';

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

export async function listBookingHistory(
  repository: BookingRepository,
  input: BookingHistoryQuery & { userId: string },
) {
  const result = await repository.listByUser({
    userId: input.userId,
    skip: (input.page - 1) * input.limit,
    take: input.limit,
  });

  return {
    bookings: result.bookings.map((booking) => ({
      ...serializeBooking(booking),
      event: serializeEvent(booking.event),
    })),
    pagination: {
      page: input.page,
      limit: input.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / input.limit),
    },
  };
}
