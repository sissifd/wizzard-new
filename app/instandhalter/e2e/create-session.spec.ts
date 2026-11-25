import { test, expect } from '@playwright/test';

test('NI/2006/EWR creates 16 TPs and asks radius', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('2006');
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByTestId('status-tag')).toHaveText('In Erfassung');
  await expect(page.getByTestId('kpi-total')).toHaveText('16');
  await expect(page.getByText('NI-----WE---2006 · Weiche, Kreuzungsweiche')).toBeVisible();
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();
  await expect(page.getByText('Grunddaten')).toBeVisible();
});

test('EWL shows Critical MessageStrip and no TPs', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('9999');
  await page.getByTestId('basicform-select').click(); // choose EWL
  await page.getByText('EWL – einfache Weiche links (noch kein Regelwerk)').click();
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByText(/liegt noch kein Regelwerk vor/)).toBeVisible();
  await expect(page.getByTestId('kpi-total')).toHaveText('0');
});
