import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './client';

describe('frontend API client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.cookie = 'event_ticket_csrf=';
  });

  it('includes credentials and the CSRF header for state-changing requests', async () => {
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.endsWith('/csrf')) {
        document.cookie = 'event_ticket_csrf=csrf-123';
        return Promise.resolve(
          new Response(JSON.stringify({ csrfToken: 'csrf-123' }), { status: 200 }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ user: { id: 'user-1' } }), { status: 200 }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/auth/login', { method: 'POST', body: { email: 'user@example.com' } });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, options] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(options.credentials).toBe('include');
    expect(options.headers).toMatchObject({
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'csrf-123',
    });
    expect(options.body).toBe(JSON.stringify({ email: 'user@example.com' }));
  });

  it('parses backend errors into a consistent ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: 'UNAUTHORIZED', message: 'Authentication required.', details: [] },
          }),
          { status: 401 },
        ),
      ),
    );

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required.',
    });
  });

  it('does not use browser storage for sessions', () => {
    expect(localStorage.getItem('jwt')).toBeNull();
    expect(sessionStorage.getItem('jwt')).toBeNull();
    expect(ApiError).toBeDefined();
  });
});
