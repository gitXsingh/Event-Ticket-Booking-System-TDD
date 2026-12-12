import { describe, expect, it } from 'vitest';
import { eventCreationSchema } from '../../src/modules/events/event.validation.js';

const validEvent = {
  eventCode: ' con-2026-01 ',
  name: 'Summer Jazz Night',
  venue: 'Grand Symphony Hall',
  category: 'CONCERT',
  eventDateTime: new Date(Date.now() + 86_400_000).toISOString(),
  ticketPrice: 75.5,
  availableSeats: 100,
};

describe('event creation validation', () => {
  it('normalizes valid event input', () => {
    expect(eventCreationSchema.parse(validEvent)).toMatchObject({
      eventCode: 'CON-2026-01',
      name: 'Summer Jazz Night',
      venue: 'Grand Symphony Hall',
      category: 'CONCERT',
      ticketPrice: 75.5,
      availableSeats: 100,
    });
  });

  it('rejects missing required fields', () => {
    const result = eventCreationSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it.each([
    ['invalid category', { category: 'FESTIVAL' }],
    ['negative price', { ticketPrice: -1 }],
    ['more than two decimal places', { ticketPrice: 10.999 }],
    ['zero seats', { availableSeats: 0 }],
    ['fractional seats', { availableSeats: 1.5 }],
    ['past date', { eventDateTime: '2020-01-01T00:00:00.000Z' }],
  ])('rejects %s', (_scenario, override) => {
    expect(eventCreationSchema.safeParse({ ...validEvent, ...override }).success).toBe(false);
  });
});
