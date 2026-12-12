import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { listBookingHistory } from '../../src/modules/bookings/booking.service.js';
import type {
  BookingHistoryRecord,
  BookingRepository,
} from '../../src/modules/bookings/booking.repository.js';

const booking: BookingHistoryRecord = {
  id: '00000000-0000-4000-8000-000000000091',
  userId: '00000000-0000-4000-8000-000000000092',
  eventId: '00000000-0000-4000-8000-000000000093',
  tickets: 2,
  totalPrice: new Prisma.Decimal('51.00'),
  status: 'CANCELLED',
  bookedAt: new Date('2026-12-12T00:00:00.000Z'),
  event: {
    id: '00000000-0000-4000-8000-000000000093',
    eventCode: 'HISTORY-01',
    name: 'History Event',
    venue: 'History Venue',
    category: 'CONCERT',
    eventDateTime: new Date('2027-01-01T19:00:00.000Z'),
    ticketPrice: new Prisma.Decimal('25.50'),
    availableSeats: 3,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  },
};

describe('booking history service', () => {
  it('serializes booking and event details with pagination metadata', async () => {
    const repository: BookingRepository = {
      createConfirmedBooking: vi.fn(),
      listByUser: vi.fn().mockResolvedValue({ bookings: [booking], total: 3 }),
      cancelConfirmedBooking: vi.fn(),
    };

    await expect(
      listBookingHistory(repository, {
        userId: booking.userId,
        page: 2,
        limit: 1,
      }),
    ).resolves.toEqual({
      bookings: [
        {
          id: booking.id,
          userId: booking.userId,
          eventId: booking.eventId,
          tickets: 2,
          totalPrice: 51,
          status: 'CANCELLED',
          bookedAt: booking.bookedAt.toISOString(),
          cancelledAt: null,
          event: {
            id: booking.event.id,
            eventCode: 'HISTORY-01',
            name: 'History Event',
            venue: 'History Venue',
            category: 'CONCERT',
            eventDateTime: booking.event.eventDateTime.toISOString(),
            ticketPrice: 25.5,
            availableSeats: 3,
            createdAt: booking.event.createdAt.toISOString(),
            updatedAt: booking.event.updatedAt.toISOString(),
          },
        },
      ],
      pagination: { page: 2, limit: 1, total: 3, totalPages: 3 },
    });
    expect(repository.listByUser).toHaveBeenCalledWith({
      userId: booking.userId,
      skip: 1,
      take: 1,
    });
  });
});
