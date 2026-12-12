import { describe, expect, it } from 'vitest';
import {
  eventIdSchema,
  eventListingQuerySchema,
} from '../../src/modules/events/event.validation.js';

describe('event listing validation', () => {
  it('applies safe pagination defaults', () => {
    expect(eventListingQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('coerces valid pagination values', () => {
    expect(eventListingQuerySchema.parse({ page: '2', limit: '10' })).toEqual({
      page: 2,
      limit: 10,
    });
  });

  it.each([
    { page: '0' },
    { page: '1.5' },
    { page: 'invalid' },
    { limit: '0' },
    { limit: '101' },
    { limit: '2.5' },
  ])('rejects invalid pagination values: %o', (query) => {
    expect(eventListingQuerySchema.safeParse(query).success).toBe(false);
  });

  it('accepts UUID event identifiers only', () => {
    expect(eventIdSchema.safeParse('00000000-0000-4000-8000-000000000001').success).toBe(true);
    expect(eventIdSchema.safeParse('not-a-uuid').success).toBe(false);
  });
});
