import { expect, test } from '@playwright/test';
import {
  database,
  E2E_PASSWORD,
  openNavigation,
  resetDatabase,
  seedEvent,
  seedUser,
  uniqueLabel,
} from './fixtures';

test.afterEach(async () => {
  await resetDatabase();
});

test('discovers, searches, books, reviews, and cancels a booking', async ({ page }, testInfo) => {
  const label = uniqueLabel(testInfo.testId);
  const email = `${label.toLowerCase()}@example.com`;
  const event = await seedEvent({
    eventCode: `${label.slice(0, 12)}-JAZZ`,
    name: `${label} Jazz Night`,
    ticketPrice: 20,
    availableSeats: 10,
  });
  await seedUser(email);

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/events$/);

  await expect(page.getByRole('heading', { name: event.name })).toBeVisible();
  await expect(page.getByText('10 seats left')).toBeVisible();
  await page.getByLabel('Event name').fill(event.name);
  await page.getByLabel('Category').selectOption('CONCERT');
  await page.getByRole('button', { name: 'Search events' }).click();
  await expect(page.getByRole('heading', { name: event.name })).toBeVisible();

  await page.getByRole('link', { name: 'Details' }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${event.id}$`));
  await expect(page.getByRole('heading', { name: event.name })).toBeVisible();
  await expect(page.getByText('Upcoming')).toBeVisible();
  await page.getByRole('link', { name: /back to events/i }).click();

  await page.getByRole('button', { name: 'Book tickets' }).click();
  await page.getByLabel('Number of tickets').fill('2');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('status')).toContainText('Booking confirmed. 8 seats left.');
  await expect(page.getByText('8 seats left', { exact: true })).toBeVisible();

  await openNavigation(page);
  await page.getByRole('link', { name: 'My tickets' }).click();
  await expect(page).toHaveURL(/\/my-tickets$/);
  await expect(page.getByRole('heading', { name: event.name })).toBeVisible();
  await expect(page.getByText('CONFIRMED', { exact: true })).toBeVisible();
  await expect(page.getByText('2 tickets')).toBeVisible();
  await expect(page.getByText('₹40.00')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByRole('status')).toContainText('Booking cancelled. 10 seats available.');
  await expect(page.getByText('CANCELLED', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('CANCELLED', { exact: true })).toBeVisible();
  await page.goto(`/events/${event.id}`);
  await expect(page.getByText('10 seats available')).toBeVisible();
  await expect(database.booking.count({ where: { status: 'CANCELLED' } })).resolves.toBe(1);
});
