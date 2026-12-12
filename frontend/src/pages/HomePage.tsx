import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div className="home-page">
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Your seat is waiting
          </p>
          <h1>
            Make a night
            <br />
            <span>of it.</span>
          </h1>
          <p className="hero-lede">
            Discover events worth leaving the house for. Find your next show, book your seats, and
            keep every ticket in one place.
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
              LIVE
              <br />
              TONIGHT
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
          <strong>Find your scene</strong>
          <span>Browse what’s happening</span>
        </div>
        <div>
          <span className="strip-number">02</span>
          <strong>Book in a snap</strong>
          <span>Simple, secure checkout</span>
        </div>
        <div>
          <span className="strip-number">03</span>
          <strong>Keep your tickets</strong>
          <span>Plans, sorted</span>
        </div>
      </section>
      <section className="home-note shell">
        <div className="pattern-block" aria-hidden="true" />
        <div>
          <p className="eyebrow">The front row starts here</p>
          <h2>
            Less scrolling.
            <br />
            More going out.
          </h2>
        </div>
        <p>
          Ticket Booth keeps the experience focused: discover great events, reserve your seats, and
          get on with the part that matters.
        </p>
      </section>
    </div>
  );
}
