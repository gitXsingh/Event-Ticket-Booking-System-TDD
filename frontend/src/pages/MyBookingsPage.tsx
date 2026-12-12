import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import {
  cancelBooking,
  listMyBookings,
  type BookingHistoryRecord,
  type CancellationResult,
} from '../api/booking-api';
import { getEvent } from '../api/events-api';
import { Badge, EmptyState, ErrorMessage, LoadingState } from '../components/UiStates';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Pagination as PaginationControls } from '../components/Pagination';

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function price(value: number) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value);
}

function bookingError(reason: unknown) {
  if (reason instanceof ApiError) return reason.message;
  return reason instanceof Error ? reason.message : 'Unable to load your bookings.';
}

function BookingCard({
  booking,
  onCancelled,
}: {
  booking: BookingHistoryRecord;
  onCancelled: (booking: BookingHistoryRecord, result: CancellationResult) => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const eligible =
    booking.status === 'CONFIRMED' && new Date(booking.event.eventDateTime).getTime() > Date.now();

  async function confirmCancellation() {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await cancelBooking(booking.id);
      let availableSeats = result.restoredSeats;
      try {
        const refreshed = await getEvent(booking.event.id);
        availableSeats = refreshed.event.availableSeats;
        onCancelled(booking, result);
      } catch {
        onCancelled(booking, result);
      }
      setDialogOpen(false);
      setSuccess(`Booking cancelled. ${availableSeats} seats available.`);
    } catch (reason) {
      setError(bookingError(reason));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="booking-card card">
      <div className="booking-card-heading">
        <div>
          <p className="eyebrow">Booking / {booking.id}</p>
          <h2>{booking.event.name}</h2>
        </div>
        <Badge tone={booking.status === 'CONFIRMED' ? 'success' : 'neutral'}>
          {booking.status}
        </Badge>
      </div>
      <p className="booking-event-meta">
        {booking.event.venue} · {formatDate(booking.event.eventDateTime)}
      </p>
      <div className="booking-details">
        <div>
          <span>Tickets</span>
          <strong>{booking.tickets} tickets</strong>
        </div>
        <div>
          <span>Total paid</span>
          <strong>{price(booking.totalPrice)}</strong>
        </div>
        <div>
          <span>Booked</span>
          <strong>{formatDate(booking.bookedAt)}</strong>
        </div>
        {booking.cancelledAt && (
          <div>
            <span>Cancelled</span>
            <strong>{formatDate(booking.cancelledAt)}</strong>
          </div>
        )}
      </div>
      {success && (
        <div className="booking-confirmation" role="status">
          {success}
        </div>
      )}
      {error && <ErrorMessage message={error} />}
      {eligible && (
        <Button
          type="button"
          variant="danger"
          disabled={submitting}
          onClick={() => setDialogOpen(true)}
        >
          Cancel booking
        </Button>
      )}
      <ConfirmDialog
        open={dialogOpen}
        title="Cancel this booking?"
        message="Your seats will be released back to this event. This action cannot be undone."
        confirmLabel={submitting ? 'Cancelling…' : 'Confirm cancellation'}
        titleId={`cancel-dialog-title-${booking.id}`}
        onCancel={() => {
          if (!submitting) setDialogOpen(false);
        }}
        onConfirm={() => void confirmCancellation()}
      />
    </article>
  );
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingHistoryRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listMyBookings({ page, limit: 20 })
      .then((result) => {
        if (!active) return;
        setBookings(result.bookings);
        setPagination(result.pagination);
      })
      .catch((reason: unknown) => {
        if (active) setError(bookingError(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page]);

  function updateCancelled(booking: BookingHistoryRecord, result: CancellationResult) {
    setBookings((current) =>
      current.map((item) =>
        item.id === booking.id
          ? {
              ...item,
              ...result.booking,
              status: 'CANCELLED',
              cancelledAt: result.booking.cancelledAt ?? new Date().toISOString(),
            }
          : item,
      ),
    );
  }

  return (
    <section className="my-bookings-page shell">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your ticket wallet</p>
          <h1>My bookings.</h1>
          <p>Every confirmed plan and its booking-time price, kept in one place.</p>
        </div>
      </div>
      {loading && <LoadingState label="Loading bookings" />}
      {!loading && error && <ErrorMessage message={error} />}
      {!loading && !error && bookings.length === 0 && (
        <>
          <EmptyState
            title="No bookings yet."
            message="Find an event and your tickets will appear here."
          />
          <PaginationControls
            page={pagination.page}
            totalPages={pagination.totalPages}
            onChange={setPage}
          />
        </>
      )}
      {!loading && !error && bookings.length > 0 && (
        <>
          <div className="booking-list">
            {bookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} onCancelled={updateCancelled} />
            ))}
          </div>
          <PaginationControls
            page={pagination.page}
            totalPages={pagination.totalPages}
            onChange={setPage}
          />
        </>
      )}
      <Link className="button button-secondary bookings-back-link" to="/events">
        Find more events
      </Link>
    </section>
  );
}
