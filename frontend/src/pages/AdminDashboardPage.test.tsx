import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';
import { AdminDashboardPage } from './AdminDashboardPage';

const event = {
  id: 'event-1',
  eventCode: 'JAZZ-2027',
  name: 'Summer Jazz Night',
  venue: 'Grand Hall',
  category: 'CONCERT' as const,
  eventDateTime: '2027-12-25T19:00:00.000Z',
  ticketPrice: 75,
  availableSeats: 100,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const adminAuth: AuthContextValue = {
  user: { id: 'admin-1', email: 'admin@example.com', role: 'ADMIN' },
  loading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={adminAuth}>
        <AdminDashboardPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('admin event dashboard', () => {
  afterEach(() => cleanup());

  it('loads events and creates a new event from the admin form', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response({ events: [event], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      )
      .mockResolvedValueOnce(response({ csrfToken: 'csrf' }))
      .mockResolvedValueOnce(
        response({ event: { ...event, id: 'event-2', eventCode: 'CONF-2027' } }, 201),
      )
      .mockResolvedValueOnce(
        response({ events: [event], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      );
    vi.stubGlobal('fetch', fetchMock);
    document.cookie = 'event_ticket_csrf=csrf';
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Summer Jazz Night' })).toBeVisible();
    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'CONF-2027' } });
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Conference' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Room A' } });
    fireEvent.change(screen.getByLabelText('Event date and time'), {
      target: { value: '2027-12-26T19:00' },
    });
    fireEvent.change(screen.getByLabelText('Ticket price'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('Available seats'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events',
        expect.objectContaining({ method: 'POST' }),
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Event created.');
  });

  it('updates details, adds seats, and handles delete conflicts after confirmation', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        response({ events: [event], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      )
      .mockResolvedValueOnce(response({ csrfToken: 'csrf' }))
      .mockResolvedValueOnce(response({ event: { ...event, name: 'Updated Jazz' } }))
      .mockResolvedValueOnce(response({ csrfToken: 'csrf' }))
      .mockResolvedValueOnce(response({ event: { ...event, availableSeats: 125 } }))
      .mockResolvedValueOnce(response({ csrfToken: 'csrf' }))
      .mockResolvedValueOnce(response({ error: { message: 'Event has booking records.' } }, 409));
    vi.stubGlobal('fetch', fetchMock);
    document.cookie = 'event_ticket_csrf=csrf';
    renderPage();
    await screen.findByRole('heading', { name: 'Summer Jazz Night' });

    fireEvent.change(screen.getByLabelText('Edit name for JAZZ-2027'), {
      target: { value: 'Updated Jazz' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes for JAZZ-2027' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/event-1',
        expect.objectContaining({ method: 'PUT' }),
      ),
    );

    fireEvent.change(screen.getByLabelText('Seats to add for JAZZ-2027'), {
      target: { value: '25' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add seats to JAZZ-2027' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/event-1/add-seats',
        expect.objectContaining({ method: 'POST' }),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete JAZZ-2027' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Event has booking records.');
  });
});
