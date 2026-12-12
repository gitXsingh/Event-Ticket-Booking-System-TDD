import { Prisma, PrismaClient, type BookingStatus } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../errors/app-error.js';

export type BookingRecord = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: Prisma.Decimal;
  status: BookingStatus;
  bookedAt: Date;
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

export interface BookingRepository {
  createConfirmedBooking(input: CreateBookingInput): Promise<BookingCreationResult>;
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
}
