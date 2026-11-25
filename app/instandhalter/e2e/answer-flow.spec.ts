import { test, expect, type Page } from '@playwright/test';

async function createNI2006(page: Page) {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('2006');
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();
}

test('invalid radius shows backend error bubble, question stays', async ({ page }) => {
  await createNI2006(page);
  await page.getByRole('textbox', { name: 'Wert eingeben' }).fill('abc');
  await page.getByRole('button', { name: 'Senden' }).click();
  await expect(page.getByTestId('bubble-error')).toContainText('ist ungültig für radius');
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();
});

test('zgv_ve=1 adds 3 TPs and shows ack with suffixes', async ({ page }) => {
  await createNI2006(page);
  // answer radius (Zahl type)
  await page.getByRole('textbox', { name: 'Wert eingeben' }).fill('190');
  await page.getByRole('button', { name: 'Senden' }).click();
  // answer rueckbaustatus (Auswahl type, options 0–9, vorgabe=0)
  await expect(page.getByText('Rückbaustatus')).toBeVisible();
  await page.getByRole('button', { name: '0', exact: true }).click();
  // answer stw_bauform (Text type)
  await expect(page.getByText('Stellwerksbauform')).toBeVisible();
  await page.getByRole('textbox', { name: 'Wert eingeben' }).fill('KSR');
  await page.getByRole('button', { name: 'Senden' }).click();
  // now on zgv_ve (Menge type), click "1"
  await expect(page.getByText('Wie viele Verschlussebenen hat die Zungenvorrichtung?')).toBeVisible();
  await page.getByRole('button', { name: '1', exact: true }).click();
  await expect(page.getByTestId('ack').last()).toContainText('ZUBA-VE-01');
  // new TPs must show "Neu · A" in the tree (ZUBA-VE TPs are automatic)
  await expect(page.getByText('Neu · A').first()).toBeVisible();
});
