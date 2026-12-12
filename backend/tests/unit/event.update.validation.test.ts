import { describe, expect, it } from 'vitest';
import { eventUpdateSchema } from '../../src/modules/events/event.validation.js';

describe('event update validation', () => {
  it('accepts each editable event field', () => {
    const result = eventUpdateSchema.parse({
      name: 'Updated Name',
      venue: 'Updated Venue',
      category: 'THEATRE',
      eventDateTime: '2027-06-01T19:00:00.000Z',
      ticketPrice: 125.5,
    });
    expect(result).toEqual({
      name: 'Updated Name',
      venue: 'Updated Venue',
      category: 'THEATRE',
      eventDateTime: new Date('2027-06-01T19:00:00.000Z'),
      ticketPrice: 125.5,
    });
  });

  it('strips immutable event code and seat inventory fields', () => {
    expect(
      eventUpdateSchema.parse({
        eventCode: 'CHANGED-CODE',
        availableSeats: 999,
        name: 'Still Updated',
      }),
    ).toEqual({ name: 'Still Updated' });
  });

  it.each([
    { name: '' },
    { ticketPrice: -1 },
    { ticketPrice: 10.999 },
    { eventDateTime: '2020-01-01T00:00:00.000Z' },
    {},
  ])('rejects invalid update input: %o', (input) => {
    expect(eventUpdateSchema.safeParse(input).success).toBe(false);
  });
});
