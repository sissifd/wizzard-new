import { test, expect, type APIRequestContext } from '@playwright/test';

const BACKEND = 'http://localhost:4004';
const AUTH_INSTANDHALTER = `Basic ${Buffer.from('instandhalter:initial').toString('base64')}`;

async function createAndSubmitSession(request: APIRequestContext, ds100: string, switchNumber: string): Promise<string> {
  const createRes = await request.post(`${BACKEND}/wizard/createSession`, {
    headers: { 'Content-Type': 'application/json', Authorization: AUTH_INSTANDHALTER },
    data: { ds100, switchNumber, basicForm: 'EWR' },
  });
  const { sessionId } = await createRes.json() as { sessionId: string };

  await request.post(`${BACKEND}/wizard/bulkSubmitWithDefaults`, {
    headers: { 'Content-Type': 'application/json', Authorization: AUTH_INSTANDHALTER },
    data: { sessionId },
  });

  return sessionId;
}

test.describe('Angaben tab', () => {
  test.beforeAll(async ({ request }) => {
    await createAndSubmitSession(request, 'NRB', '807');
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('listitem', { name: /Weiche 807/ }).first()
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('listitem', { name: /Weiche 807/ }).first().click();
    await expect(page.getByText('Abgeleitete TPs')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('tab', { name: /Angaben/ }).click();
    // Wait for answers to load — Grunddaten group header (ui5-li-group-header) always present
    await expect(page.locator('ui5-li-group-header').filter({ hasText: 'Grunddaten' }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('answers tab shows grouped answers with herkunft tags', async ({ page }) => {
    // Area group "Grunddaten" visible (rueckbaustatus has vorgabe, so it always appears)
    await expect(page.locator('ui5-li-group-header').filter({ hasText: 'Grunddaten' }).first()).toBeVisible();
    // Question text from Grunddaten group is visible
    await expect(page.getByText('Rückbaustatus').first()).toBeVisible();
  });

  test('invalid value in edit dialog shows MessageStrip Negative, dialog stays open', async ({ page }) => {
    // Find edit button on a Menge field (zgv_ve: "Wie viele Verschlussebenen hat die Zungenvorrichtung?")
    const veRow = page.locator('ui5-li-custom').filter({ hasText: /Verschlussebenen hat/ }).first();
    await veRow.getByRole('button', { name: 'Angabe ändern' }).click();

    // Dialog opens — Menge type shows Buttons 0–5 and an Input
    await expect(page.getByText(/Bisher:.*Typ Menge/).first()).toBeVisible({ timeout: 5_000 });

    // Fill invalid non-numeric value in the Input (Menge type)
    await page.getByRole('textbox', { name: 'Wert eingeben' }).fill('abc');

    // Click Übernehmen
    await page.getByRole('button', { name: 'Übernehmen' }).first().click();

    // Dialog must still be open — backend rejects invalid Menge value
    await expect(page.getByText(/Bisher:.*Typ Menge/).first()).toBeVisible({ timeout: 10_000 });
    // Backend error message contains "ungültig" — scope to the actual error, not Herkunft tags
    await expect(page.getByText(/ist ungültig|ungültig/).first()).toBeVisible({ timeout: 5_000 });
  });

  test('valid edit updates and shows toast', async ({ page }) => {
    // Find the edit button for zgv_vsfa (JaNein field — "Haben die Verschlussebenen eine Verschlussfachabdeckung?")
    const vsfahRow = page.locator('ui5-li-custom').filter({ hasText: /Verschlussfachabdeckung/ }).first();
    await vsfahRow.getByRole('button', { name: 'Angabe ändern' }).click();

    // Dialog opens — JaNein type shows "Ja" and "Nein" buttons
    await expect(page.getByText(/Bisher:.*Typ JaNein/).first()).toBeVisible({ timeout: 5_000 });

    // Click one of the JaNein buttons (alternating between runs; just pick "Ja")
    await page.getByRole('button', { name: 'Ja' }).click();

    // Apply
    await page.getByRole('button', { name: 'Übernehmen' }).first().click();

    // Toast should appear with "Angabe geändert"
    await expect(page.getByText(/Angabe geändert/).first()).toBeVisible({ timeout: 15_000 });
  });
});
