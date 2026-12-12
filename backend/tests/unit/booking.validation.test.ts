import { describe, expect, it } from 'vitest';
import { bookingCreationSchema } from '../../src/modules/bookings/booking.validation.js';

describe('booking validation', () => {
  it('accepts positive whole-number ticket quantities', () => {
    expect(bookingCreationSchema.parse({ tickets: 2 })).toEqual({ tickets: 2 });
  });

  it.each([{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, {}, { tickets: '2' }])(
    'rejects invalid ticket quantity: %o',
    (input) => {
      expect(bookingCreationSchema.safeParse(input).success).toBe(false);
    },
  );
});
