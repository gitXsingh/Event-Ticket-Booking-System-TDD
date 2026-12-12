import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('application shell', () => {
  it('shows the product name', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Event Ticket Booking System' })).toBeVisible();
  });
});
