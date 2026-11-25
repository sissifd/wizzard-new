import { test, expect } from '@playwright/test';

test('start state matches design', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Neue Weiche')).toBeVisible();
  // ui5-tag innerText includes shadow-DOM "Tag" noise; textContent stays in light DOM only
  expect(await page.getByTestId('status-tag').evaluate((el) => el.textContent?.trim())).toBe('Entwurf');
  await expect(page.getByRole('button', { name: 'Einreichen' })).toBeDisabled();
  await expect(page.getByText('Noch keine Weiche angelegt')).toBeVisible();
  await expect(page.getByText(/Hallo! Ich lege mit dir/)).toBeVisible();
  await expect(page.getByLabel('Betriebsstelle')).toBeVisible();
  await expect(page.getByLabel('Weichennummer')).toBeVisible();
});

test('Grundbauform select contains only EWR and EWL', async ({ page }) => {
  await page.goto('/');
  const select = page.locator('ui5-select');
  // ui5-option elements are slotted in light DOM — readable via evaluate
  const values = await select.evaluate((el) =>
    [...el.querySelectorAll('ui5-option')].map((o) => o.getAttribute('value')),
  );
  expect(values).toEqual(['EWR', 'EWL']);
});
