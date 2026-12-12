import { describe, expect, it, vi } from 'vitest';
import { loginUser } from '../../src/modules/auth/auth.service.js';

const credentials = { email: 'user@example.com', password: 'CorrectPassword123!' };

describe('loginUser', () => {
  it('verifies the bcrypt hash and returns a safe user summary', async () => {
    const repository = {
      findByEmail: vi.fn().mockResolvedValue({
        id: 'user-1',
        name: 'A User',
        email: 'user@example.com',
        passwordHash: 'bcrypt-hash',
        role: 'USER',
        createdAt: new Date('2026-12-12T00:00:00.000Z'),
      }),
      create: vi.fn(),
    };
    const passwordVerifier = vi.fn().mockResolvedValue(true);

    const user = await loginUser(credentials, repository, passwordVerifier);

    expect(repository.findByEmail).toHaveBeenCalledWith('user@example.com');
    expect(passwordVerifier).toHaveBeenCalledWith('CorrectPassword123!', 'bcrypt-hash');
    expect(user).toEqual({
      id: 'user-1',
      name: 'A User',
      email: 'user@example.com',
      role: 'USER',
      createdAt: new Date('2026-12-12T00:00:00.000Z'),
    });
    expect(user).not.toHaveProperty('passwordHash');
  });

  it.each([
    ['an incorrect password', { passwordHash: 'bcrypt-hash' }, false],
    ['an unregistered email', null, true],
  ])('returns the same generic error for %s', async (_scenario, storedUser, verificationResult) => {
    const repository = {
      findByEmail: vi.fn().mockResolvedValue(storedUser),
      create: vi.fn(),
    };
    const passwordVerifier = vi.fn().mockResolvedValue(verificationResult);

    await expect(loginUser(credentials, repository, passwordVerifier)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      statusCode: 401,
      message: 'Invalid email or password.',
    });
  });
});
