import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { cancelBooking } from '../../src/modules/bookings/booking.service.js';
import type {
  BookingRecord,
  BookingRepository,
} from '../../src/modules/bookings/booking.repository.js';

const booking: BookingRecord = {
  id: '00000000-0000-4000-8000-000000000201',
  userId: '00000000-0000-4000-8000-000000000202',
  eventId: '00000000-0000-4000-8000-000000000203',
  tickets: 3,
  totalPrice: new Prisma.Decimal('76.50'),
  status: 'CANCELLED',
  bookedAt: new Date('2026-12-12T00:00:00.000Z'),
  cancelledAt: new Date('2026-12-12T01:00:00.000Z'),
};

describe('booking cancellation service', () => {
  it('serializes the cancelled booking and restored seat count', async () => {
    const repository: BookingRepository = {
      createConfirmedBooking: vi.fn(),
      listByUser: vi.fn(),
      cancelConfirmedBooking: vi.fn().mockResolvedValue({ booking, restoredSeats: 8 }),
    };

    await expect(
      cancelBooking({ bookingId: booking.id, userId: booking.userId }, repository),
    ).resolves.toEqual({
      booking: {
        id: booking.id,
        userId: booking.userId,
        eventId: booking.eventId,
        tickets: 3,
        totalPrice: 76.5,
        status: 'CANCELLED',
        bookedAt: booking.bookedAt.toISOString(),
        cancelledAt: booking.cancelledAt?.toISOString(),
      },
      restoredSeats: 8,
    });
    expect(repository.cancelConfirmedBooking).toHaveBeenCalledWith({
      bookingId: booking.id,
      userId: booking.userId,
    });
  });
});
