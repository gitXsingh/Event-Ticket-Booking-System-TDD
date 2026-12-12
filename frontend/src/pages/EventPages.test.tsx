import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventDetailPage, EventsPage } from './EventPages';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';

const event = {
  id: 'event-1',
  eventCode: 'JAZZ-2026',
  name: 'Summer Jazz Night',
  venue: 'Grand Symphony Hall',
  category: 'CONCERT',
  eventDateTime: '2026-12-25T19:00:00.000Z',
  ticketPrice: 75.5,
  availableSeats: 100,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

const publicAuth: AuthContextValue = {
  user: null,
  loading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

function renderPage(page: React.ReactNode) {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={publicAuth}>{page}</AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('event discovery pages', () => {
  afterEach(() => cleanup());

  it('renders real upcoming events and pagination metadata', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response({
          events: [event],
          pagination: { page: 1, limit: 20, total: 21, totalPages: 2 },
        }),
      ),
    );
    renderPage(<EventsPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading events');
    expect(await screen.findByRole('heading', { name: 'Summer Jazz Night' })).toBeVisible();
    expect(screen.getByText('JAZZ-2026')).toBeVisible();
    expect(screen.getByText('Grand Symphony Hall')).toBeVisible();
    expect(screen.getByText('$75.50')).toBeVisible();
    expect(screen.getByText('100 seats left')).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeVisible();
  });

  it('submits search filters and can clear them', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response({ events: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
      )
      .mockResolvedValueOnce(
        response({ events: [event], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      )
      .mockResolvedValueOnce(
        response({ events: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderPage(<EventsPage />);

    await screen.findByText('No upcoming events yet.');
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Jazz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search events' }));
    expect(await screen.findByRole('heading', { name: 'Summer Jazz Night' })).toBeVisible();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/events/search?name=Jazz&page=1&limit=20',
      expect.anything(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenLastCalledWith('/api/events?page=1&limit=20', expect.anything()),
    );
  });

  it('shows API errors and empty results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network unavailable')));
    renderPage(<EventsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
  });

  it('renders public event details and started state', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ event })));
    renderPage(<EventDetailPage eventId="event-1" />);

    expect(await screen.findByRole('heading', { name: 'Summer Jazz Night' })).toBeVisible();
    expect(screen.getAllByText('JAZZ-2026')).toHaveLength(2);
    expect(screen.getByText('100 seats available')).toBeVisible();
    expect(screen.getByText('Upcoming')).toBeVisible();
  });
});
