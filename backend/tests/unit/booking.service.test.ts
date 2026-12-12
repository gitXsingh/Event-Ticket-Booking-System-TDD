import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { createBooking } from '../../src/modules/bookings/booking.service.js';
import type {
  BookingRecord,
  BookingRepository,
} from '../../src/modules/bookings/booking.repository.js';

const booking: BookingRecord = {
  id: '00000000-0000-4000-8000-000000000071',
  userId: '00000000-0000-4000-8000-000000000072',
  eventId: '00000000-0000-4000-8000-000000000073',
  tickets: 2,
  totalPrice: new Prisma.Decimal('51.00'),
  status: 'CONFIRMED',
  bookedAt: new Date('2026-12-12T00:00:00.000Z'),
};

describe('booking service', () => {
  it('creates and safely serializes a booking result', async () => {
    const repository: BookingRepository = {
      createConfirmedBooking: vi.fn().mockResolvedValue({ booking, remainingSeats: 3 }),
      listByUser: vi.fn(),
      cancelConfirmedBooking: vi.fn(),
    };

    await expect(
      createBooking(
        { userId: booking.userId, eventId: booking.eventId, tickets: booking.tickets },
        repository,
      ),
    ).resolves.toEqual({
      booking: {
        id: booking.id,
        userId: booking.userId,
        eventId: booking.eventId,
        tickets: 2,
        totalPrice: 51,
        status: 'CONFIRMED',
        bookedAt: booking.bookedAt.toISOString(),
      },
      remainingSeats: 3,
    });
    expect(repository.createConfirmedBooking).toHaveBeenCalledWith({
      userId: booking.userId,
      eventId: booking.eventId,
      tickets: 2,
    });
  });
});
