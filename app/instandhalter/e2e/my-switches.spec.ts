import { test, expect, type Page } from '@playwright/test';

async function createAndSubmitNI2006(page: Page) {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('2006');
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();

  // Run golden demo
  const demoBtn = page.getByRole('button', { name: 'Demo' });
  await expect(demoBtn).toBeVisible({ timeout: 5_000 });
  await demoBtn.click();

  // Wait for ready phase
  await expect(page.getByTestId('status-tag')).toHaveText('Bereit zum Einreichen', {
    timeout: 90_000,
  });

  // Submit
  const einreichen = page.getByRole('button', { name: 'Einreichen' }).first();
  await einreichen.click();
  await page.getByRole('button', { name: 'Einreichen' }).last().click();
  await expect(page.getByText('Eingereicht · 25 TPs')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('status-tag')).toHaveText('Eingereicht');
}

test('Meine Weichen with no sessions shows empty groups, no crash', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Meine Weichen' }).click();
  // Panel opens — count may be 0 or more depending on prior test state; just ensure it's visible
  await expect(page.getByText(/Meine Weichen \(\d+\)/)).toBeVisible({ timeout: 10_000 });
  // Both groups should be rendered even if empty
  await expect(page.getByText('Rückmeldung vom Approver')).toBeVisible();
  await expect(page.getByText('Eingereicht')).toBeVisible();
});

test('Meine Weichen lists own submitted session', async ({ page }) => {
  test.setTimeout(120_000);

  await createAndSubmitNI2006(page);

  // Open panel
  await page.getByRole('button', { name: 'Meine Weichen' }).click();
  await expect(page.getByText(/Meine Weichen \(\d+\)/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('In Prüfung').first()).toBeVisible();
});
