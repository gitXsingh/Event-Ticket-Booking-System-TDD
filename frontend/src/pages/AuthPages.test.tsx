import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { LoginPage, RegisterPage } from './AuthPages';

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

describe('authentication pages', () => {
  afterEach(() => cleanup());

  it('validates login fields before submitting', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          response(
            { error: { code: 'UNAUTHORIZED', message: 'Authentication required.', details: [] } },
            401,
          ),
        ),
    );
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: /sign in/i })).toBeEnabled());
    vi.mocked(fetch).mockClear();
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('submits registration fields and shows backend errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response(
          { error: { code: 'UNAUTHORIZED', message: 'Authentication required.', details: [] } },
          401,
        ),
      )
      .mockImplementationOnce(() => {
        document.cookie = 'event_ticket_csrf=csrf-register';
        return Promise.resolve(response({ csrfToken: 'csrf-register' }));
      })
      .mockResolvedValueOnce(
        response(
          { error: { code: 'CONFLICT', message: 'Email already registered.', details: [] } },
          409,
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /create account/i })).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email already registered.');
  });
});
