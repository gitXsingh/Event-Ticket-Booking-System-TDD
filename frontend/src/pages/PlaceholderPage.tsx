import { Link } from 'react-router-dom';
import { EmptyState } from '../components/UiStates';

const copy = {
  events: {
    eyebrow: 'Event discovery',
    title: 'Find your next night out.',
    message: 'The event catalogue is ready for its first listings.',
  },
  login: {
    eyebrow: 'Welcome back',
    title: 'Sign in to your booth.',
    message: 'Authentication is coming in the next feature slice.',
  },
  register: {
    eyebrow: 'Join the audience',
    title: 'Make room for more plans.',
    message: 'Account creation is coming in the next feature slice.',
  },
  tickets: {
    eyebrow: 'Your ticket wallet',
    title: 'Your tickets will live here.',
    message: 'Booking history and cancellation controls are coming soon.',
  },
  admin: {
    eyebrow: 'Backstage',
    title: 'Event administration.',
    message: 'Admin event tools will be added in the next feature slice.',
  },
} as const;

export function PlaceholderPage({ section }: { section: keyof typeof copy }) {
  const content = copy[section];
  return (
    <section className="placeholder-page shell">
      <p className="eyebrow">{content.eyebrow}</p>
      <h1>{content.title}</h1>
      <EmptyState title="Foundation ready" message={content.message} />
      <Link className="button button-secondary" to="/">
        Back to home
      </Link>
    </section>
  );
}

export function NotFoundPage() {
  return (
    <section className="placeholder-page shell">
      <p className="eyebrow">404 / wrong aisle</p>
      <h1>
        That page missed
        <br />
        the show.
      </h1>
      <EmptyState
        title="Nothing here yet"
        message="The address you entered does not match a Ticket Booth page."
      />
      <Link className="button button-primary" to="/">
        Return home
      </Link>
    </section>
  );
}
