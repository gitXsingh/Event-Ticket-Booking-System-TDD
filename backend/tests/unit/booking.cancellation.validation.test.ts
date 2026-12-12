import { describe, expect, it } from 'vitest';
import { bookingIdSchema } from '../../src/modules/bookings/booking.validation.js';

describe('booking cancellation validation', () => {
  it('accepts a booking UUID', () => {
    expect(bookingIdSchema.safeParse('00000000-0000-4000-8000-000000000201').success).toBe(true);
  });

  it('rejects malformed booking identifiers', () => {
    expect(bookingIdSchema.safeParse('not-a-uuid').success).toBe(false);
  });
});
