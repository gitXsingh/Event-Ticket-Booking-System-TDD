import { expect, test } from '@playwright/test';
import {
  database,
  E2E_PASSWORD,
  localDateTime,
  openNavigation,
  resetDatabase,
  seedUser,
  uniqueLabel,
} from './fixtures';

test.afterEach(async () => {
  await resetDatabase();
});

test('keeps admin functionality unavailable to a normal user', async ({ page }, testInfo) => {
  const email = `${uniqueLabel(testInfo.testId).toLowerCase()}@example.com`;
  await seedUser(email);

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/events$/);
  await page.goto('/admin');

  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});

test('creates, updates, adds seats to, and deletes an unbooked event as ADMIN', async ({
  page,
}, testInfo) => {
  const label = uniqueLabel(testInfo.testId);
  const email = `${label.toLowerCase()}@example.com`;
  await seedUser(email, 'ADMIN');

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await openNavigation(page);
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const eventCode = `${label.slice(0, 16)}-ADM`;
  const eventName = `${label} Showcase`;
  const updatedName = `${eventName} Updated`;
  const futureDate = new Date(Date.now() + 172_800_000);
  await page.getByLabel('Event code').fill(eventCode);
  await page.getByLabel('Event name').fill(eventName);
  await page.getByLabel('Venue').fill('E2E Admin Hall');
  await page.getByLabel('Category').selectOption('THEATRE');
  await page.getByLabel('Event date and time').fill(localDateTime(futureDate));
  await page.getByLabel('Ticket price').fill('35');
  await page.getByLabel('Available seats').fill('50');
  const creationResponse = page.waitForResponse(
    (response) => response.url().endsWith('/api/events') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create event' }).click();
  expect((await creationResponse).status()).toBe(201);

  await expect(page.getByText('Event created.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: eventName })).toBeVisible();
  await expect(page.getByText('50', { exact: true })).toBeVisible();

  await page.getByLabel(`Edit name for ${eventCode}`).fill(updatedName);
  await page.getByRole('button', { name: `Save changes for ${eventCode}` }).click();
  await expect(page.getByText('Event details saved.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: updatedName })).toBeVisible();

  await page.getByLabel(`Seats to add for ${eventCode}`).fill('5');
  await page.getByRole('button', { name: `Add seats to ${eventCode}` }).click();
  await expect(page.getByText('5 seats added.', { exact: true })).toBeVisible();
  await expect(page.getByText('55', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: `Delete ${eventCode}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByText('No events yet')).toBeVisible();
  await expect(database.event.count({ where: { eventCode } })).resolves.toBe(0);
});
