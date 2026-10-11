import { expect, test } from '@playwright/test';

test('shows the available tools and opens the image editor', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ultimate Web Tools' })).toBeVisible();
  await expect(page.getByRole('button', { name: /shortcuts/i })).toBeVisible();
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  await expect(page.getByRole('button', { name: /choose files/i })).toBeVisible();
});

test('opens and closes the keyboard shortcut modal', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /shortcuts/i }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden();
});
