import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge, EmptyState, ErrorMessage, LoadingState } from './UiStates';

describe('reusable UI states', () => {
  it('renders loading and empty states accessibly', () => {
    render(
      <>
        <LoadingState label="Finding events" />
        <EmptyState title="No tickets" message="Your ticket wallet is empty." />
      </>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Finding events');
    expect(screen.getByRole('heading', { name: 'No tickets' })).toBeVisible();
  });

  it('renders errors and status badges', () => {
    render(
      <>
        <ErrorMessage message="Please try again." />
        <Badge tone="success">Confirmed</Badge>
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again.');
    expect(screen.getByText('Confirmed')).toHaveClass('badge-success');
  });
});
