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

test.describe('TP-Struktur tab', () => {
  test.beforeAll(async ({ request }) => {
    await createAndSubmitSession(request, 'NRB', '806');
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('listitem', { name: /Weiche 806/ }).first()
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('listitem', { name: /Weiche 806/ }).first().click();
    // Wait until the DynamicPage detail has loaded (KPI section appears)
    await expect(page.getByText('Abgeleitete TPs')).toBeVisible({ timeout: 10_000 });
    // Click the TP-Struktur tab explicitly to ensure it is active
    await page.getByRole('tab', { name: /TP-Struktur/ }).click();
  });

  test('TP tree renders TreeItemCustom nodes with suffix and meta', async ({ page }) => {
    // Synthetic root with the exact rootKey for NRB/806
    await expect(page.getByText(/NRB----WE----806.*Weiche, Kreuzungsweiche/)).toBeVisible();
    // Level-0 TP with ZUBA- suffix and label
    await expect(page.getByText(/ZUBA- · Zungenvorrichtungsbereich/).first()).toBeVisible();
    // Meta line contains Pos.
    await expect(page.getByText(/Pos\./).first()).toBeVisible();
  });

  test('hint button opens the assistant panel', async ({ page }) => {
    await page.locator('[icon="hint"]').first().click();
    await expect(page.getByText('Prüfassistent').first()).toBeVisible({ timeout: 5_000 });
  });
});
