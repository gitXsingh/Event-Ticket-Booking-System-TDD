import { describe, expect, it, vi } from 'vitest';
import { registerUser } from '../../src/modules/auth/auth.service.js';

describe('registerUser', () => {
  it('hashes the password, persists a USER, and returns a safe user summary', async () => {
    const repository = {
      findByEmail: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({
        id: 'user-1',
        name: 'A User',
        email: 'user@example.com',
        role: 'USER',
        createdAt: new Date('2026-12-12T00:00:00.000Z'),
        passwordHash: 'hashed-password',
      }),
    };
    const passwordHasher = vi.fn().mockResolvedValue('hashed-password');

    const user = await registerUser(
      { name: 'A User', email: 'user@example.com', password: 'StrongPassword123!' },
      repository,
      passwordHasher,
    );

    expect(passwordHasher).toHaveBeenCalledWith('StrongPassword123!');
    expect(repository.create).toHaveBeenCalledWith({
      name: 'A User',
      email: 'user@example.com',
      passwordHash: 'hashed-password',
      role: 'USER',
    });
    expect(user).toEqual({
      id: 'user-1',
      name: 'A User',
      email: 'user@example.com',
      role: 'USER',
      createdAt: new Date('2026-12-12T00:00:00.000Z'),
    });
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicate email before creating another user', async () => {
    const repository = {
      findByEmail: vi.fn().mockResolvedValue({ id: 'existing-user' }),
      create: vi.fn(),
    };

    await expect(
      registerUser(
        { name: 'A User', email: 'user@example.com', password: 'StrongPassword123!' },
        repository,
        vi.fn(),
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT', statusCode: 409 });

    expect(repository.create).not.toHaveBeenCalled();
  });
});
