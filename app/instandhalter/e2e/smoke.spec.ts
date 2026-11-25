import { test, expect } from '@playwright/test';
test('app boots with German ShellBar titles', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Weiche aufnehmen')).toBeVisible();
  await expect(page.getByText('TP-Wizard · Instandhalter')).toBeVisible();
});
