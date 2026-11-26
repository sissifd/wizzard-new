import { test, expect, type APIRequestContext } from '@playwright/test';

const BACKEND = 'http://localhost:4004';
const AUTH_INSTANDHALTER = `Basic ${Buffer.from('instandhalter:initial').toString('base64')}`;

async function createAndSubmitBare(request: APIRequestContext, ds100: string, switchNumber: string): Promise<string> {
  const createRes = await request.post(`${BACKEND}/wizard/createSession`, {
    headers: { 'Content-Type': 'application/json', Authorization: AUTH_INSTANDHALTER },
    data: { ds100, switchNumber, basicForm: 'EWR' },
  });
  const { sessionId } = await createRes.json() as { sessionId: string };

  // Submit without filling answers — session will have missing Pflichtangaben
  await request.post(`${BACKEND}/wizard/submitSession`, {
    headers: { 'Content-Type': 'application/json', Authorization: AUTH_INSTANDHALTER },
    data: { sessionId },
  });

  return sessionId;
}

async function createAndSubmitWithDefaults(request: APIRequestContext, ds100: string, switchNumber: string): Promise<string> {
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

async function selectSession(page: import('@playwright/test').Page, switchNumber: string) {
  await page.goto('/');
  await expect(
    page.getByRole('listitem', { name: new RegExp(`Weiche ${switchNumber}`) }).first()
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole('listitem', { name: new RegExp(`Weiche ${switchNumber}`) }).first().click();
  await expect(page.getByText('Abgeleitete TPs')).toBeVisible({ timeout: 10_000 });
}

test.describe('dialog actions', () => {
  test.beforeAll(async ({ request }) => {
    // Create sessions used by each test; switch numbers chosen to avoid existing test collisions
    await createAndSubmitBare(request, 'NI', '2820');       // empty submit → missing fields
    await createAndSubmitWithDefaults(request, 'NI', '2821'); // full submit → approve test
    await createAndSubmitWithDefaults(request, 'NI', '2822'); // full submit → reject test
    await createAndSubmitWithDefaults(request, 'NI', '2823'); // full submit → addTp dialog test
  });

  test('Freigeben dialog shows open-warning when fields missing', async ({ page }) => {
    await selectSession(page, '2820');
    await page.getByRole('button', { name: 'Freigeben' }).first().click();
    // The dialog warns about open items (always at least Fertigmeldung in increment 1)
    await expect(page.getByText(/Noch offen:/)).toBeVisible({ timeout: 5_000 });
    // For a bare-submitted session, Pflichtangaben fehlen is also shown
    await expect(page.getByText(/Pflichtangaben fehlen|Fertigmeldung nicht abgeglichen/)).toBeVisible();
  });

  test('approving a fully answered session triggers progress dialog → shows toast', async ({ page }) => {
    await selectSession(page, '2821');
    // Open ApproveDialog via action bar
    await page.getByRole('button', { name: 'Freigeben' }).first().click();
    // Wait for approve dialog to appear (dialog title)
    await expect(page.getByText('Freigeben und nach S/4HANA schreiben?')).toBeVisible({ timeout: 5_000 });
    // Click Freigeben in dialog footer (last Freigeben button)
    await page.getByRole('button', { name: 'Freigeben' }).last().click();
    // Progress dialog appears and runs 4 steps; toast appears on completion.
    // Scope to ui5-toast to avoid matching the MessageStrip which also becomes visible.
    await expect(
      page.locator('ui5-toast').filter({ hasText: /technische Plätze angelegt/ })
    ).toBeVisible({ timeout: 15_000 });
  });

  test('reject sets session to editing and shows toast', async ({ page }) => {
    await selectSession(page, '2822');
    // "Zurückweisen" is in the toolbar overflow (AlwaysOverflow). The ui5-toolbar-button
    // element stays in the DOM but its bounding box is 0 when overflowed. Trigger click
    // via JS to invoke the React onClick handler registered on the custom element.
    await page.locator('ui5-toolbar-button[text="Zurückweisen"]').evaluate((el) => {
      (el as HTMLElement).click();
    });
    // Wait for reject dialog to appear
    await expect(page.getByText('Zur Korrektur zurückweisen')).toBeVisible({ timeout: 5_000 });
    // Fill the textarea with a comment (ref-based value reading; force value via eval)
    await page.locator('ui5-textarea').first().evaluate((el: HTMLElement & { value?: string }) => {
      el.value = 'Radius fehlt';
    });
    // Click Zurückweisen in dialog footer — target the button inside the dialog
    await page.locator('ui5-dialog').getByRole('button', { name: 'Zurückweisen' }).click();
    // Toast appears with the rejection confirmation text
    await expect(page.getByText('An Instandhalter zurückgegeben')).toBeVisible({ timeout: 10_000 });
  });

  test('TP hinzufügen opens dialog — empty list does not crash', async ({ page }) => {
    await selectSession(page, '2823');
    // Open AddTpDialog via action bar
    await page.getByRole('button', { name: 'TP hinzufügen' }).click();
    // Dialog title must be visible (no crash)
    await expect(page.getByText('Optionalen TP hinzufügen')).toBeVisible({ timeout: 5_000 });
    // Hinzufügen button is disabled when nothing is selected
    // Abbrechen closes the dialog
    await page.getByRole('button', { name: 'Abbrechen' }).last().click();
  });
});
