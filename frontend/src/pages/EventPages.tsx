import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { bookEvent } from '../api/booking-api';
import {
  getEvent,
  listEvents,
  searchEvents,
  type EventCategory,
  type EventRecord,
  type Pagination,
  type SearchFilters,
} from '../api/events-api';
import { Badge } from '../components/UiStates';
import { EmptyState, ErrorMessage, LoadingState } from '../components/UiStates';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Pagination as PaginationControls } from '../components/Pagination';
import { useAuth } from '../auth/useAuth';

const categories: EventCategory[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'];
const defaultPagination: Pagination = { page: 1, limit: 20, total: 0, totalPages: 0 };

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function price(value: number) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value);
}

function eventError(reason: unknown) {
  if (reason instanceof ApiError) return reason.message;
  return reason instanceof Error ? reason.message : 'Unable to load events.';
}

function EventCard({
  event,
  onAvailabilityChange,
}: {
  event: EventRecord;
  onAvailabilityChange: (event: EventRecord) => void;
}) {
  return (
    <article className="event-card card">
      <div className="event-card-topline">
        <Badge tone="accent">{event.category}</Badge>
        <span className="event-code">{event.eventCode}</span>
      </div>
      <h2>{event.name}</h2>
      <p className="event-meta">{event.venue}</p>
      <p className="event-meta">{formatDate(event.eventDateTime)}</p>
      <div className="event-card-footer">
        <div>
          <strong>{price(event.ticketPrice)}</strong>
          <span>{event.availableSeats} seats left</span>
        </div>
        <Link className="button button-secondary" to={`/events/${event.id}`}>
          Details
        </Link>
      </div>
      <BookingControl event={event} onAvailabilityChange={onAvailabilityChange} />
    </article>
  );
}

export function BookingControl({
  event,
  onAvailabilityChange,
}: {
  event: EventRecord;
  onAvailabilityChange: (event: EventRecord) => void;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tickets, setTickets] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const started = new Date(event.eventDateTime).getTime() <= Date.now();

  if (event.availableSeats === 0)
    return (
      <div className="booking-control">
        <Button type="button" disabled>
          Sold out
        </Button>
      </div>
    );
  if (started)
    return (
      <div className="booking-control">
        <Button type="button" disabled>
          Event started
        </Button>
      </div>
    );
  if (!user)
    return (
      <div className="booking-control">
        <Link className="button button-primary" to="/login">
          Sign in to book
        </Link>
      </div>
    );

  async function submit(bookingEvent: FormEvent) {
    bookingEvent.preventDefault();
    setError(null);
    const quantity = Number(tickets);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Enter a whole number of at least 1.');
      return;
    }
    if (quantity > event.availableSeats) {
      setError(`Only ${event.availableSeats} seats are available.`);
      return;
    }
    setSubmitting(true);
    try {
      const result = await bookEvent(event.id, quantity);
      try {
        const refreshed = await getEvent(event.id);
        onAvailabilityChange(refreshed.event);
        setConfirmation(`Booking confirmed. ${refreshed.event.availableSeats} seats left.`);
      } catch {
        onAvailabilityChange({ ...event, availableSeats: result.remainingSeats });
        setConfirmation(`Booking confirmed. ${result.remainingSeats} seats left.`);
      }
      setOpen(false);
    } catch (reason) {
      setError(eventError(reason));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="booking-control">
      {confirmation && (
        <div className="booking-confirmation" role="status">
          {confirmation}
        </div>
      )}
      {!open ? (
        <Button type="button" onClick={() => setOpen(true)}>
          Book tickets
        </Button>
      ) : (
        <form className="booking-form" onSubmit={submit} noValidate>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          <Field
            id={`tickets-${event.id}`}
            label="Number of tickets"
            type="number"
            min="1"
            max={event.availableSeats}
            step="1"
            value={tickets}
            onChange={(inputEvent) => setTickets(inputEvent.target.value)}
          />
          <div className="booking-actions">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Booking…' : 'Confirm booking'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

type SearchForm = {
  name: string;
  venue: string;
  category: string;
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
};

const emptySearch: SearchForm = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

function toSearchFilters(form: SearchForm): SearchFilters {
  return {
    name: form.name.trim() || undefined,
    venue: form.venue.trim() || undefined,
    category: (form.category || undefined) as EventCategory | undefined,
    startDate: form.startDate || undefined,
    endDate: form.endDate || undefined,
    minPrice: form.minPrice || undefined,
    maxPrice: form.maxPrice || undefined,
  };
}

export function EventsPage() {
  const [form, setForm] = useState<SearchForm>(emptySearch);
  const [filters, setFilters] = useState<SearchFilters | null>(null);
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [pagination, setPagination] = useState(defaultPagination);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const request = filters
      ? searchEvents({ ...filters, page, limit: 20 })
      : listEvents({ page, limit: 20 });
    void request
      .then((result) => {
        if (!active) return;
        setEvents(result.events);
        setPagination(result.pagination);
      })
      .catch((reason: unknown) => {
        if (active) setError(eventError(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, page]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setFilters(toSearchFilters(form));
  }

  function clearFilters() {
    setForm(emptySearch);
    setPage(1);
    setFilters(null);
  }

  function updateEvent(updatedEvent: EventRecord) {
    setEvents((current) =>
      current.map((event) => (event.id === updatedEvent.id ? updatedEvent : event)),
    );
  }

  return (
    <section className="event-discovery shell">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Event discovery</p>
          <h1>Find your next night out.</h1>
          <p>Browse upcoming events or search the whole ticket calendar.</p>
        </div>
      </div>
      <form className="search-panel card" onSubmit={submit}>
        <div className="search-fields">
          <Field
            id="event-name"
            label="Event name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Field
            id="event-venue"
            label="Venue"
            value={form.venue}
            onChange={(event) => setForm({ ...form, venue: event.target.value })}
          />
          <label className="field" htmlFor="event-category">
            <span>Category</span>
            <select
              id="event-category"
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <Field
            id="event-start-date"
            label="From"
            type="date"
            value={form.startDate}
            onChange={(event) => setForm({ ...form, startDate: event.target.value })}
          />
          <Field
            id="event-end-date"
            label="To"
            type="date"
            value={form.endDate}
            onChange={(event) => setForm({ ...form, endDate: event.target.value })}
          />
          <Field
            id="event-min-price"
            label="Min price"
            type="number"
            min="0"
            step="0.01"
            value={form.minPrice}
            onChange={(event) => setForm({ ...form, minPrice: event.target.value })}
          />
          <Field
            id="event-max-price"
            label="Max price"
            type="number"
            min="0"
            step="0.01"
            value={form.maxPrice}
            onChange={(event) => setForm({ ...form, maxPrice: event.target.value })}
          />
        </div>
        <div className="search-actions">
          <Button type="submit">Search events</Button>
          <Button type="button" variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      </form>
      {loading && <LoadingState label="Loading events" />}
      {!loading && error && <ErrorMessage message={error} />}
      {!loading && !error && events.length === 0 && (
        <EmptyState
          title={filters ? 'No events match your search.' : 'No upcoming events yet.'}
          message="Try another search or check back soon for the next listing."
        />
      )}
      {!loading && !error && events.length > 0 && (
        <>
          <div className="event-grid">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onAvailabilityChange={updateEvent} />
            ))}
          </div>
          <PaginationControls
            page={pagination.page}
            totalPages={pagination.totalPages}
            onChange={setPage}
          />
        </>
      )}
    </section>
  );
}

export function EventDetailPage({ eventId }: { eventId?: string }) {
  const routeParams = useParams<{ id: string }>();
  const id = eventId ?? routeParams.id;
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError('Event not found.');
      setLoading(false);
      return;
    }
    let active = true;
    void getEvent(id)
      .then((result) => {
        if (active) setEvent(result.event);
      })
      .catch((reason: unknown) => {
        if (active) setError(eventError(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading)
    return (
      <section className="event-detail shell">
        <LoadingState label="Loading event" />
      </section>
    );
  if (error)
    return (
      <section className="event-detail shell">
        <ErrorMessage message={error} />
      </section>
    );
  if (!event)
    return (
      <section className="event-detail shell">
        <EmptyState title="Event unavailable" message="This event could not be found." />
      </section>
    );

  const started = new Date(event.eventDateTime).getTime() <= Date.now();
  return (
    <section className="event-detail shell">
      <Link className="back-link" to="/events">
        ← Back to events
      </Link>
      <div className="detail-ticket card">
        <div className="event-card-topline">
          <Badge tone="accent">{event.category}</Badge>
          <span className="event-code">{event.eventCode}</span>
        </div>
        <h1>{event.name}</h1>
        <div className="detail-grid">
          <div>
            <span>Event code</span>
            <strong>{event.eventCode}</strong>
          </div>
          <div>
            <span>Venue</span>
            <strong>{event.venue}</strong>
          </div>
          <div>
            <span>Date and time</span>
            <strong>{formatDate(event.eventDateTime)}</strong>
          </div>
          <div>
            <span>Ticket price</span>
            <strong>{price(event.ticketPrice)}</strong>
          </div>
          <div>
            <span>Availability</span>
            <strong>{event.availableSeats} seats available</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>{started ? 'Started' : 'Upcoming'}</strong>
          </div>
        </div>
        <BookingControl event={event} onAvailabilityChange={setEvent} />
      </div>
    </section>
  );
}
