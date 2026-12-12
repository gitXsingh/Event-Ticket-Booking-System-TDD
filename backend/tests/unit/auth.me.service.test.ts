import { describe, expect, it } from 'vitest';
import { serializeAuthenticatedUser } from '../../src/modules/auth/auth.service.js';

describe('authenticated session identity serialization', () => {
  it('returns only the verified identity fields', () => {
    expect(
      serializeAuthenticatedUser({
        id: 'user-1',
        email: 'user@example.com',
        role: 'USER',
      }),
    ).toEqual({ id: 'user-1', email: 'user@example.com', role: 'USER' });
  });
});
