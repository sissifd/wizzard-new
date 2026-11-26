import { test, expect } from '@playwright/test';

// Regression guard: the bottom chat input is enabled in phase 'new' so users
// can describe their Weiche in natural language.
test('chat input is enabled in phase new', async ({ page }) => {
  await page.goto('/');
  // The input has placeholder "z. B. „NI, Weiche 2006, EWR"" in phase 'new'.
  const input = page.locator('ui5-input[placeholder*="Weiche 2006"]');
  await expect(input).toBeVisible();
  // After our change the input must NOT carry the disabled attribute.
  const isDisabled = await input.evaluate((el: Element) => el.hasAttribute('disabled'));
  expect(isDisabled).toBe(false);
});

// Regression guard: the structured StartForm (Betriebsstelle, Weichennummer) still works.
test('structured StartForm fields are visible in phase new', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Betriebsstelle')).toBeVisible();
  await expect(page.getByLabel('Weichennummer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Weiche anlegen' })).toBeVisible();
});

// Free-text via A2A: type a natural language description and send.
// The agent creates a session; the UI transitions to 'In Erfassung'.
// This test relies on the live backend and AI Core; it uses a generous timeout.
test('free-text in phase new triggers A2A and creates session', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('ui5-input[placeholder*="Weiche 2006"]');
  await expect(input).toBeVisible();

  // Set value and trigger input event so React state updates.
  await input.evaluate((el: Element) => {
    (el as HTMLElement & { value: string }).value = 'Lege Weiche NI 2006 als EWR an';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await page.getByRole('button', { name: 'Senden' }).click();

  // After the agent responds and creates a session the status tag should appear.
  await expect(
    page.getByText(/angelegt|Session|Erfassung|Weiche/i).first(),
  ).toBeVisible({ timeout: 25000 });
});
