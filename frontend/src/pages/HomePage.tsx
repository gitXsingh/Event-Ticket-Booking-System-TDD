import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div className="home-page">
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Your next event starts here
          </p>
          <h1>
            Find your next event.
            <br />
          </h1>
          <p className="hero-lede">
            Discover events worth going out for. Find what’s next, book your tickets, and manage
            your bookings in one place.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/events">
              Browse events <span aria-hidden="true">→</span>
            </Link>
            <Link className="text-link" to="/register">
              Create an account <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="pixel-sun" />
          <div className="hero-ticket">
            <span className="ticket-label">ADMIT ONE</span>
            <strong>
              YOUR NEXT
              <br />
              EVENT
            </strong>
            <span className="ticket-barcode">▌▌▌▌ ▌▌ ▌▌▌</span>
          </div>
          <span className="pixel-star star-one">✦</span>
          <span className="pixel-star star-two">✦</span>
        </div>
      </section>
      <section className="home-strip shell" aria-label="Platform features">
        <div>
          <span className="strip-number">01</span>
          <strong>Discover events</strong>
          <span>Browse what’s happening</span>
        </div>
        <div>
          <span className="strip-number">02</span>
          <strong>Book your tickets</strong>
          <span>Quick and easy booking</span>
        </div>
        <div>
          <span className="strip-number">03</span>
          <strong>Manage your bookings</strong>
          <span>Your bookings, all in one place</span>
        </div>
      </section>
      <section className="home-note shell">
        <div className="pattern-block" aria-hidden="true" />
        <div>
          <p className="eyebrow">Your next event starts here</p>
          <h2>
            Less scrolling.
            <br />
            More going out.
          </h2>
        </div>
        <p>
          Ticket Booth keeps the experience focused: discover events, book your tickets, and manage
          your bookings with ease.
        </p>
      </section>
    </div>
  );
}
