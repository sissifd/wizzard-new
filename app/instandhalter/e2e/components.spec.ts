import { test, expect } from '@playwright/test';

test('StatusTag renders German status text with correct design', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('status-draft')).toHaveText('Entwurf');
  await expect(page.getByTestId('status-ready')).toHaveText('Bereit zum Einreichen');
});
test('AOTag shows A and O', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('ao-a')).toHaveText('A');
  await expect(page.getByTestId('ao-o')).toHaveText('O');
});
test('error ChatBubble renders its text', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('bubble-error')).toContainText('Fehler');
});
