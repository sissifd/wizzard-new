import { test, expect } from '@playwright/test';

test('app boots with German ShellBar titles', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Weichen prüfen und freigeben')).toBeVisible();
  await expect(page.getByText('TP-Wizard · Approver')).toBeVisible();
});
