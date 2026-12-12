import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';

function Probe() {
  const auth = useAuth();
  return (
    <div>
      <output data-testid="status">
        {auth.loading ? 'loading' : (auth.user?.role ?? 'signed-out')}
      </output>
      <button onClick={() => void auth.login('user@example.com', 'Password123!')}>login</button>
      <button onClick={() => void auth.logout()}>logout</button>
    </div>
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AuthProvider', () => {
  afterEach(() => cleanup());

  it('restores a verified session through /auth/me', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ user: { id: 'admin-1', email: 'admin@example.com', role: 'ADMIN' } }),
        ),
    );
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ADMIN'));
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/me$/),
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('logs in through CSRF and updates identity without storing a JWT', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: 'UNAUTHORIZED', message: 'Authentication required.', details: [] } },
          401,
        ),
      )
      .mockImplementationOnce(() => {
        document.cookie = 'event_ticket_csrf=csrf-login';
        return Promise.resolve(jsonResponse({ csrfToken: 'csrf-login' }));
      })
      .mockResolvedValueOnce(
        jsonResponse({ user: { id: 'user-1', email: 'user@example.com', role: 'USER' } }),
      );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signed-out'));
    fireEvent.click(screen.getByRole('button', { name: 'login' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('USER'));
    expect(localStorage.getItem('jwt')).toBeNull();
    expect(sessionStorage.getItem('jwt')).toBeNull();
  });

  it('logs out and clears the authenticated identity', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ user: { id: 'user-1', email: 'user@example.com', role: 'USER' } }),
      )
      .mockImplementationOnce(() => {
        document.cookie = 'event_ticket_csrf=csrf-logout';
        return Promise.resolve(jsonResponse({ csrfToken: 'csrf-logout' }));
      })
      .mockResolvedValueOnce(jsonResponse({ message: 'Logged out successfully.' }));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('USER'));
    fireEvent.click(screen.getByRole('button', { name: 'logout' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signed-out'));
  });
});
