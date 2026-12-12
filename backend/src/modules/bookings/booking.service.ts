import type {
  BookingRecord,
  BookingRepository,
  CancelBookingInput,
  CreateBookingInput,
} from './booking.repository.js';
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

export function serializeCancelledBooking(booking: BookingRecord) {
  return {
    ...serializeBooking(booking),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
  };
}

export function serializeBookingHistory(booking: BookingRecord) {
  return {
    ...serializeBooking(booking),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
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
      ...serializeBookingHistory(booking),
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

export async function cancelBooking(input: CancelBookingInput, repository: BookingRepository) {
  const result = await repository.cancelConfirmedBooking(input);
  return {
    booking: serializeCancelledBooking(result.booking),
    restoredSeats: result.restoredSeats,
  };
}
