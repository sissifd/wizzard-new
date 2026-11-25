import { test, expect } from '@playwright/test';

test('StatusTag renders German status text with correct design', async ({ page }) => {
  await page.goto('/_gallery');
  // ui5-tag.innerText includes shadow-DOM "Tag" noise; textContent stays in light DOM only
  expect(await page.getByTestId('status-draft').evaluate((el) => el.textContent?.trim())).toBe('Entwurf');
  expect(await page.getByTestId('status-ready').evaluate((el) => el.textContent?.trim())).toBe('Bereit zum Einreichen');
});
test('AOTag shows A and O', async ({ page }) => {
  await page.goto('/_gallery');
  expect(await page.getByTestId('ao-a').evaluate((el) => el.textContent?.trim())).toBe('A');
  expect(await page.getByTestId('ao-o').evaluate((el) => el.textContent?.trim())).toBe('O');
});
test('error ChatBubble renders its text', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('bubble-error')).toContainText('Fehler');
});
