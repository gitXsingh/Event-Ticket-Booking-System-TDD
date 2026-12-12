import { describe, expect, it } from 'vitest';
import { addSeatsSchema } from '../../src/modules/events/event.validation.js';

describe('add seats validation', () => {
  it('accepts a positive whole-number seat quantity', () => {
    expect(addSeatsSchema.parse({ seats: 5 })).toEqual({ seats: 5 });
  });

  it.each([{ seats: 0 }, { seats: -1 }, { seats: 1.5 }, {}, { seats: '5' }])(
    'rejects invalid seat quantity: %o',
    (input) => {
      expect(addSeatsSchema.safeParse(input).success).toBe(false);
    },
  );
});
