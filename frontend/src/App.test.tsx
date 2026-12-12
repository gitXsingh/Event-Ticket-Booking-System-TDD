import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('application foundation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        if (String(input).endsWith('/auth/me')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
              }),
              { status: 401, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              events: [],
              pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }),
    );
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders the landing page and shared navigation', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: /find your next event/i })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Find events' })).toBeVisible();
  });

  it('switches themes and persists the preference', () => {
    const view = render(<App />);
    const toggle = screen.getByRole('button', { name: /switch to dark mode/i });

    fireEvent.click(toggle);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('ticketbooth-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeVisible();

    view.unmount();
    render(<App />);
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeVisible();
  });

  it('opens mobile navigation and routes to the event placeholder', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /toggle navigation/i }));
    fireEvent.click(screen.getByRole('link', { name: 'Find events' }));

    expect(window.location.pathname).toBe('/events');
    expect(screen.getByRole('heading', { name: /find your next night out/i })).toBeVisible();
  });

  it('renders a not-found page for unknown routes', () => {
    window.history.pushState({}, '', '/unknown-aisle');
    render(<App />);

    expect(screen.getByRole('heading', { name: /that page missed the show/i })).toBeVisible();
    expect(screen.getByRole('link', { name: /return home/i })).toBeVisible();
  });

  it('redirects unauthenticated users away from protected routes', async () => {
    window.history.pushState({}, '', '/my-tickets');
    render(<App />);

    expect(await screen.findByRole('heading', { name: /sign in to/i })).toBeVisible();
  });

  it('keeps admin routes restricted to verified administrators', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ user: { id: 'user-1', email: 'user@example.com', role: 'USER' } }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
    );
    window.history.pushState({}, '', '/admin');
    render(<App />);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /find your next night out/i })).toBeVisible(),
    );
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });
});
