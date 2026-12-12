import { expect, test } from '@playwright/test';
import { database, E2E_PASSWORD, openNavigation, resetDatabase, uniqueLabel } from './fixtures';

test.afterEach(async () => {
  await resetDatabase();
});

test('registers, restores, logs out, and protects authenticated workflows', async ({
  page,
}, testInfo) => {
  const email = `${uniqueLabel(testInfo.testId).toLowerCase()}@example.com`;

  await page.goto('/register');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByLabel('Name')).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await page.getByLabel('Name').fill('Browser User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/events$/);
  await openNavigation(page);
  await expect(page.getByRole('link', { name: 'My tickets' })).toBeVisible();
  await expect(database.user.count({ where: { email } })).resolves.toBe(1);

  await page.reload();
  await openNavigation(page);
  await expect(page.getByRole('link', { name: 'My tickets' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await openNavigation(page);
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto('/my-tickets');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: /sign in to/i })).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/my-tickets$/);
  await page.reload();
  await openNavigation(page);
  await expect(page.getByRole('link', { name: 'My tickets' })).toBeVisible();
});
