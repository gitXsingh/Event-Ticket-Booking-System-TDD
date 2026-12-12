import { describe, expect, it } from 'vitest';
import { eventSearchQuerySchema } from '../../src/modules/events/event.validation.js';

describe('event search validation', () => {
  it('accepts and normalizes supported search filters', () => {
    expect(
      eventSearchQuerySchema.parse({
        name: '  jazz ',
        venue: ' hall ',
        category: 'CONCERT',
        startDate: '2027-01-01T00:00:00.000Z',
        endDate: '2027-12-31T23:59:59.000Z',
        minPrice: '10.50',
        maxPrice: '100',
        page: '2',
        limit: '5',
      }),
    ).toMatchObject({
      name: 'jazz',
      venue: 'hall',
      category: 'CONCERT',
      minPrice: 10.5,
      maxPrice: 100,
      page: 2,
      limit: 5,
    });
  });

  it.each([
    { category: 'FESTIVAL' },
    { startDate: 'not-a-date' },
    { endDate: 'not-a-date' },
    { minPrice: '-1' },
    { maxPrice: '-1' },
    { minPrice: '10.999' },
    { name: '' },
  ])('rejects invalid search values: %o', (query) => {
    expect(eventSearchQuerySchema.safeParse(query).success).toBe(false);
  });

  it('rejects inverted date and price ranges', () => {
    expect(
      eventSearchQuerySchema.safeParse({
        startDate: '2027-12-31',
        endDate: '2027-01-01',
      }).success,
    ).toBe(false);
    expect(eventSearchQuerySchema.safeParse({ minPrice: '100', maxPrice: '10' }).success).toBe(
      false,
    );
  });
});
