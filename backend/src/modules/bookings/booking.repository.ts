import { Prisma, PrismaClient, type BookingStatus } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../errors/app-error.js';
import type { EventRecord } from '../events/event.repository.js';

export type BookingRecord = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: Prisma.Decimal;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt?: Date | null;
};

export type CreateBookingInput = {
  userId: string;
  eventId: string;
  tickets: number;
};

export type BookingCreationResult = {
  booking: BookingRecord;
  remainingSeats: number;
};

export type ListBookingsInput = {
  userId: string;
  skip: number;
  take: number;
};

export type BookingHistoryRecord = BookingRecord & {
  event: EventRecord;
};

export type CancelBookingInput = {
  bookingId: string;
  userId: string;
};

export type BookingCancellationResult = {
  booking: BookingRecord;
  restoredSeats: number;
};

export interface BookingRepository {
  createConfirmedBooking(input: CreateBookingInput): Promise<BookingCreationResult>;
  listByUser(
    input: ListBookingsInput,
  ): Promise<{ bookings: BookingHistoryRecord[]; total: number }>;
  cancelConfirmedBooking(input: CancelBookingInput): Promise<BookingCancellationResult>;
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly database: PrismaClient) {}

  async createConfirmedBooking({ userId, eventId, tickets }: CreateBookingInput) {
    return this.database.$transaction(async (transaction) => {
      const now = new Date();
      const updated = await transaction.event.updateMany({
        where: {
          id: eventId,
          eventDateTime: { gt: now },
          availableSeats: { gte: tickets },
        },
        data: { availableSeats: { decrement: tickets } },
      });

      if (updated.count === 0) {
        const event = await transaction.event.findUnique({ where: { id: eventId } });
        if (!event) throw new NotFoundError('Event not found.');
        if (event.eventDateTime <= now) throw new ConflictError('Event has already started.');
        throw new ConflictError('Insufficient seats available.');
      }

      const event = await transaction.event.findUniqueOrThrow({ where: { id: eventId } });
      const booking = await transaction.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: event.ticketPrice.mul(tickets),
          status: 'CONFIRMED',
        },
      });

      return { booking, remainingSeats: event.availableSeats };
    });
  }

  async listByUser({ userId, skip, take }: ListBookingsInput) {
    const where = { userId };
    const [total, bookings] = await this.database.$transaction([
      this.database.booking.count({ where }),
      this.database.booking.findMany({
        where,
        include: { event: true },
        orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
        skip,
        take,
      }),
    ]);
    return { total, bookings };
  }

  async cancelConfirmedBooking({ bookingId, userId }: CancelBookingInput) {
    return this.database.$transaction(async (transaction) => {
      const now = new Date();
      const updated = await transaction.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
          event: { eventDateTime: { gt: now } },
        },
        data: { status: 'CANCELLED', cancelledAt: now },
      });

      if (updated.count === 0) {
        const booking = await transaction.booking.findFirst({
          where: { id: bookingId, userId },
          include: { event: true },
        });
        if (!booking) throw new NotFoundError('Booking not found.');
        if (booking.status === 'CANCELLED') {
          throw new ConflictError('Booking is already cancelled.');
        }
        if (booking.event.eventDateTime <= now) {
          throw new ConflictError('Booking cannot be cancelled after the event has started.');
        }
        throw new ConflictError('Booking cannot be cancelled.');
      }

      const booking = await transaction.booking.findUniqueOrThrow({ where: { id: bookingId } });
      const event = await transaction.event.update({
        where: { id: booking.eventId },
        data: { availableSeats: { increment: booking.tickets } },
      });
      return { booking, restoredSeats: event.availableSeats };
    });
  }
}
