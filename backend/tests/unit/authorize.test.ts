import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { authorize } from '../../src/middleware/authorize.js';

function requestWithRole(role?: 'USER' | 'ADMIN') {
  return { user: role ? { id: 'user-1', email: 'user@example.com', role } : undefined } as Request;
}

describe('authorize middleware', () => {
  it('allows an authenticated user whose role is allowed', () => {
    const next = vi.fn();

    authorize('ADMIN')(requestWithRole('ADMIN'), {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects a USER from an ADMIN-only route with 403', () => {
    const next = vi.fn();

    authorize('ADMIN')(requestWithRole('USER'), {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'FORBIDDEN', statusCode: 403 }),
    );
  });

  it('allows multiple roles without duplicating middleware', () => {
    const next = vi.fn();

    authorize('USER', 'ADMIN')(requestWithRole('USER'), {} as Response, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('keeps missing authentication as a 401 concern', () => {
    const next = vi.fn();

    authorize('USER')(requestWithRole(), {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'UNAUTHORIZED', statusCode: 401 }),
    );
  });
});
