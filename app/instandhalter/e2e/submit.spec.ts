import { test, expect, type Page } from '@playwright/test';

async function createNI2006(page: Page) {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('2006');
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();
}

test('golden NI_W2006 reaches ready and submits', async ({ page }) => {
  test.setTimeout(120_000);

  await createNI2006(page);

  // Trigger demo golden answers
  const demoBtn = page.getByRole('button', { name: 'Demo' });
  await expect(demoBtn).toBeVisible({ timeout: 5_000 });
  await demoBtn.click();

  // Wait for ready phase: all 25 TPs, 0 open, Einreichen enabled
  await expect(page.getByTestId('status-tag')).toHaveText('Bereit zum Einreichen', { timeout: 90_000 });
  await expect(page.getByTestId('kpi-total')).toHaveText('25');
  await expect(page.getByTestId('kpi-open')).toHaveText('0');

  const einreichen = page.getByRole('button', { name: 'Einreichen' }).first();
  await expect(einreichen).toBeEnabled();

  // Open submit dialog
  await einreichen.click();

  // Confirm in dialog
  await page.getByRole('button', { name: 'Einreichen' }).last().click();

  // Toast appears
  await expect(page.getByText('Eingereicht · 25 TPs')).toBeVisible({ timeout: 10_000 });

  // Phase becomes submitted
  await expect(page.getByTestId('status-tag')).toHaveText('Eingereicht');
});
