import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  updateEvent,
  type CreateEventInput,
} from '../api/admin-api';
import { listEvents } from '../api/events-api';
import type { EventCategory, EventRecord, Pagination } from '../api/events-api';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { Pagination as PaginationControls } from '../components/Pagination';
import { Badge, EmptyState, ErrorMessage, LoadingState } from '../components/UiStates';

const categories: EventCategory[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'];
const emptyPagination: Pagination = { page: 1, limit: 20, total: 0, totalPages: 0 };
const blankForm: CreateEventInput = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'CONCERT',
  eventDateTime: '',
  ticketPrice: 0,
  availableSeats: 1,
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function price(value: number) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value);
}

function message(reason: unknown, fallback: string) {
  return reason instanceof ApiError || reason instanceof Error ? reason.message : fallback;
}

function toIso(value: string) {
  return new Date(value).toISOString();
}

function AdminEventCard({
  event,
  onChanged,
  onDeleted,
}: {
  event: EventRecord;
  onChanged: (event: EventRecord) => void;
  onDeleted: (id: string) => void;
}) {
  const [name, setName] = useState(event.name);
  const [venue, setVenue] = useState(event.venue);
  const [category, setCategory] = useState<EventCategory>(event.category);
  const [eventDateTime, setEventDateTime] = useState(event.eventDateTime.slice(0, 16));
  const [ticketPrice, setTicketPrice] = useState(String(event.ticketPrice));
  const [seats, setSeats] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save(eventForm: FormEvent) {
    eventForm.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await updateEvent(event.id, {
        name,
        venue,
        category,
        eventDateTime: toIso(eventDateTime),
        ticketPrice: Number(ticketPrice),
      });
      onChanged(result.event);
      setNotice('Event details saved.');
    } catch (reason) {
      setError(message(reason, 'Unable to update event.'));
    } finally {
      setBusy(false);
    }
  }

  async function addSeats(eventForm: FormEvent) {
    eventForm.preventDefault();
    const quantity = Number(seats);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Enter a positive whole number of seats.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await addEventSeats(event.id, quantity);
      onChanged(result.event);
      setSeats('');
      setNotice(`${quantity} seats added.`);
    } catch (reason) {
      setError(message(reason, 'Unable to add seats.'));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await deleteEvent(event.id);
      onDeleted(event.id);
      setNotice('Event deleted.');
    } catch (reason) {
      setError(message(reason, 'Unable to delete event.'));
    } finally {
      setConfirmDelete(false);
      setBusy(false);
    }
  }

  return (
    <article className="admin-event-card card">
      <div className="admin-event-summary">
        <div>
          <Badge tone="accent">{event.category}</Badge>
          <p className="event-code">{event.eventCode}</p>
          <h2>{event.name}</h2>
          <p className="event-meta">
            {event.venue} · {formatDate(event.eventDateTime)}
          </p>
        </div>
        <div className="admin-availability">
          <strong>{event.availableSeats}</strong>
          <span>seats available</span>
          <strong>{price(event.ticketPrice)}</strong>
        </div>
      </div>
      <div className="admin-event-actions">
        <form onSubmit={save} className="admin-inline-form">
          <h3>Edit event details</h3>
          <Field
            id={`edit-name-${event.id}`}
            label={`Edit name for ${event.eventCode}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Field
            id={`edit-venue-${event.id}`}
            label={`Edit venue for ${event.eventCode}`}
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
          <label htmlFor={`edit-category-${event.id}`}>Category</label>
          <select
            id={`edit-category-${event.id}`}
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
          >
            {categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <Field
            id={`edit-date-${event.id}`}
            label={`Edit date for ${event.eventCode}`}
            type="datetime-local"
            value={eventDateTime}
            onChange={(e) => setEventDateTime(e.target.value)}
          />
          <Field
            id={`edit-price-${event.id}`}
            label={`Edit price for ${event.eventCode}`}
            type="number"
            min="0"
            step="0.01"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
          />
          <Button type="submit" disabled={busy} aria-label={`Save changes for ${event.eventCode}`}>
            Save changes
          </Button>
        </form>
        <form onSubmit={addSeats} className="admin-inline-form">
          <h3>Increase availability</h3>
          <Field
            id={`seats-${event.id}`}
            label={`Seats to add for ${event.eventCode}`}
            type="number"
            min="1"
            step="1"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
          />
          <Button type="submit" disabled={busy} aria-label={`Add seats to ${event.eventCode}`}>
            Add seats
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            aria-label={`Delete ${event.eventCode}`}
          >
            Delete event
          </Button>
        </form>
      </div>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {error && <ErrorMessage message={error} />}
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this event?"
        message="This cannot be undone. Events with booking records are protected by the backend."
        confirmLabel="Delete event"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </article>
  );
}

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(blankForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listEvents({ page: targetPage, limit: 20 });
        setEvents(result.events);
        setPagination(result.pagination);
      } catch (reason) {
        setError(message(reason, 'Unable to load admin events.'));
      } finally {
        setLoading(false);
      }
    },
    [page],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  async function submit(eventForm: FormEvent) {
    eventForm.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createEvent({
        ...form,
        eventDateTime: toIso(form.eventDateTime),
        ticketPrice: Number(form.ticketPrice),
        availableSeats: Number(form.availableSeats),
      });
      setForm(blankForm);
      setNotice('Event created.');
      await load(page);
    } catch (reason) {
      setError(message(reason, 'Unable to create event.'));
    } finally {
      setSubmitting(false);
    }
  }

  function replaceEvent(updated: EventRecord) {
    setEvents((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }

  function removeEvent(id: string) {
    setEvents((current) => current.filter((item) => item.id !== id));
  }

  return (
    <section className="admin-page shell">
      <p className="eyebrow">Backstage</p>
      <h1>Manage the ticket calendar.</h1>
      <p className="page-intro">
        Create events, tune their details, and keep seat inventory accurate.
      </p>
      <form className="admin-create-form card" onSubmit={submit}>
        <h2>Create an event</h2>
        <div className="admin-form-grid">
          <Field
            id="event-code"
            label="Event code"
            required
            value={form.eventCode}
            onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
          />
          <Field
            id="event-name"
            label="Event name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Field
            id="event-venue"
            label="Venue"
            required
            value={form.venue}
            onChange={(e) => setForm({ ...form, venue: e.target.value })}
          />
          <div className="field">
            <label htmlFor="event-category">Category</label>
            <select
              id="event-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
            >
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <Field
            id="event-date"
            label="Event date and time"
            type="datetime-local"
            required
            value={form.eventDateTime}
            onChange={(e) => setForm({ ...form, eventDateTime: e.target.value })}
          />
          <Field
            id="event-price"
            label="Ticket price"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.ticketPrice}
            onChange={(e) => setForm({ ...form, ticketPrice: Number(e.target.value) })}
          />
          <Field
            id="event-seats"
            label="Available seats"
            type="number"
            min="1"
            step="1"
            required
            value={form.availableSeats}
            onChange={(e) => setForm({ ...form, availableSeats: Number(e.target.value) })}
          />
        </div>
        <Button type="submit" disabled={submitting}>
          Create event
        </Button>
      </form>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {loading && <LoadingState label="Loading admin events" />}
      {!loading && error && <ErrorMessage message={error} />}
      {!loading && !error && events.length === 0 && (
        <EmptyState
          title="No events yet"
          message="Create the first event for the ticket calendar."
        />
      )}
      {!loading && !error && events.length > 0 && (
        <div className="admin-event-list">
          {events.map((event) => (
            <AdminEventCard
              key={event.id}
              event={event}
              onChanged={replaceEvent}
              onDeleted={removeEvent}
            />
          ))}
        </div>
      )}
      {!loading && !error && (
        <PaginationControls
          page={pagination.page}
          totalPages={pagination.totalPages}
          onChange={setPage}
        />
      )}
    </section>
  );
}
