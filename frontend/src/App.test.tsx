import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';

describe('application foundation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders the landing page and shared navigation', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: /make a night of it/i })).toBeVisible();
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
});
