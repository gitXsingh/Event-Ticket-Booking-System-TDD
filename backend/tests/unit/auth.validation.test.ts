import { describe, expect, it } from 'vitest';
import { registrationSchema } from '../../src/modules/auth/auth.validation.js';

describe('registration validation', () => {
  it('accepts a valid registration and defaults the role to USER', () => {
    const result = registrationSchema.parse({
      name: 'Anmol Singh',
      email: ' ANMOL@example.com ',
      password: 'StrongPassword123!',
    });

    expect(result).toEqual({
      name: 'Anmol Singh',
      email: 'anmol@example.com',
      password: 'StrongPassword123!',
      role: 'USER',
    });
  });

  it.each([
    [{ email: 'user@example.com', password: 'StrongPassword123!' }, 'name'],
    [{ name: 'A User', password: 'StrongPassword123!' }, 'email'],
    [{ name: 'A User', email: 'user@example.com' }, 'password'],
  ])('rejects a missing required field (%s)', (payload, field) => {
    const result = registrationSchema.safeParse(payload);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true);
    }
  });

  it('rejects an invalid email', () => {
    expect(
      registrationSchema.safeParse({
        name: 'A User',
        email: 'not-an-email',
        password: 'StrongPassword123!',
      }).success,
    ).toBe(false);
  });

  it.each(['short', 'password', '12345678', ''])('rejects a weak password: %s', (password) => {
    expect(
      registrationSchema.safeParse({
        name: 'A User',
        email: 'user@example.com',
        password,
      }).success,
    ).toBe(false);
  });

  it('does not allow a client-provided ADMIN role', () => {
    const result = registrationSchema.parse({
      name: 'A User',
      email: 'user@example.com',
      password: 'StrongPassword123!',
      role: 'ADMIN',
    });

    expect(result.role).toBe('USER');
  });
});
