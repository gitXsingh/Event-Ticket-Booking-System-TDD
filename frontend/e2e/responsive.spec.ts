import { expect, test } from '@playwright/test';

test('critical navigation and authentication form remain accessible at the project viewport', async ({
  page,
}) => {
  await page.goto('/register');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByLabel('Name')).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 700) {
    await page.getByRole('button', { name: /toggle navigation/i }).click();
    await expect(page.getByRole('link', { name: 'Find events' })).toBeVisible();
  } else {
    await expect(page.getByRole('link', { name: 'Find events' })).toBeVisible();
  }
});
