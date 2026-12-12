import { describe, expect, it } from 'vitest';
import { bookingHistoryQuerySchema } from '../../src/modules/bookings/booking.validation.js';

describe('booking history validation', () => {
  it('uses the standard pagination defaults', () => {
    expect(bookingHistoryQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it.each([
    { page: 0 },
    { page: -1 },
    { page: 1.5 },
    { limit: 0 },
    { limit: 101 },
    { limit: 'many' },
  ])('rejects invalid pagination: %o', (query) => {
    expect(bookingHistoryQuerySchema.safeParse(query).success).toBe(false);
  });
});
