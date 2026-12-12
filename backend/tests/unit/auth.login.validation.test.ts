import { describe, expect, it } from 'vitest';
import { loginSchema } from '../../src/modules/auth/auth.validation.js';

describe('login validation', () => {
  it('normalizes the email address', () => {
    expect(loginSchema.parse({ email: ' USER@example.com ', password: 'secret' })).toEqual({
      email: 'user@example.com',
      password: 'secret',
    });
  });

  it.each([
    [{ password: 'secret' }, 'email'],
    [{ email: 'user@example.com' }, 'password'],
    [{ email: 'not-an-email', password: 'secret' }, 'email'],
    [{ email: 'user@example.com', password: '' }, 'password'],
  ])('rejects malformed login input (%s)', (payload, field) => {
    const result = loginSchema.safeParse(payload);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true);
    }
  });
});
