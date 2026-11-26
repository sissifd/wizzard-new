import { test, expect, type APIRequestContext } from '@playwright/test';

const BACKEND = 'http://localhost:4004';
const AUTH_INSTANDHALTER = `Basic ${Buffer.from('instandhalter:initial').toString('base64')}`;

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

async function openAssistant(page: import('@playwright/test').Page) {
  await page.locator('ui5-toolbar-button[text="Prüfassistent"]').evaluate((el) => {
    (el as HTMLElement).click();
  });
  // Verify panel is open: close button is unique to the assistant panel
  await expect(page.getByRole('button', { name: 'Schließen' })).toBeVisible({ timeout: 10_000 });
}

test.describe('Prüfassistent', () => {
  test.beforeAll(async ({ request }) => {
    await createAndSubmitWithDefaults(request, 'NRB', '9100');
  });

  test.beforeEach(async ({ page }) => {
    await selectSession(page, '9100');
    await openAssistant(page);
  });

  test('selecting a session opens assistant with greeting', async ({ page }) => {
    // greeting message contains "TPs abgeleitet"
    await expect(page.getByText(/TPs abgeleitet/)).toBeVisible({ timeout: 10_000 });
  });

  test('chip Offene Klärungen responds even with no Klärungen', async ({ page }) => {
    // click "Offene Klärungen" chip — use filter-by-text since chip buttons use light-DOM text
    await page.locator('ui5-button').filter({ hasText: 'Offene Klärungen' }).click();
    await expect(page.getByText(/Keine offenen Klärungen/)).toBeVisible({ timeout: 5_000 });
  });

  test('chip Pflicht-TPs shows vollstaendigkeit response', async ({ page }) => {
    await page.locator('ui5-button').filter({ hasText: 'Sind alle Pflicht-TPs erfasst?' }).click();
    // Should show either "Vollständig: Ja" or "Vollständig: Nein"
    await expect(page.getByText(/Vollständig:/)).toBeVisible({ timeout: 10_000 });
  });

  test('chip Vorgaben lists agent-default answers', async ({ page }) => {
    await page.locator('ui5-button').filter({ hasText: 'Welche Werte sind Vorgaben?' }).click();
    // Should show either a list of Vorgaben or "Keine Vorgaben"
    await expect(
      page.getByText(/Vorgaben:|Keine Vorgaben/)
    ).toBeVisible({ timeout: 10_000 });
  });

  test('close button hides assistant panel', async ({ page }) => {
    await page.getByRole('button', { name: 'Schließen' }).click();
    // After close, the panel should be gone — the chip buttons disappear
    await expect(
      page.locator('ui5-button').filter({ hasText: 'Offene Klärungen' })
    ).not.toBeVisible({ timeout: 5_000 });
  });

  test('free-text question does not show stub message', async ({ page }) => {
    // type a question in the free-text input
    const input = page.locator('ui5-input').last();
    await input.evaluate((el: any) => { el.value = 'Was ist ZUBA-?'; });
    await input.evaluate((el: any) => el.dispatchEvent(new Event('input', { bubbles: true })));
    // click send button
    await page.locator('ui5-button[icon="paper-plane"]').click();
    // should NOT show the old stub text
    await expect(page.getByText('Freitext-Fragen sind im zweiten Inkrement verfügbar.')).not.toBeVisible({ timeout: 15_000 });
  });
});

test.describe('Verlauf Reiter', () => {
  test.beforeAll(async ({ request }) => {
    await createAndSubmitWithDefaults(request, 'NRB', '9101');
  });

  test.beforeEach(async ({ page }) => {
    await selectSession(page, '9101');
  });

  test('Verlauf tab shows Timeline with event timestamps', async ({ page }) => {
    await page.getByRole('tab', { name: 'Verlauf' }).click();
    // Timeline items are ui5-timeline-item with titleText attribute
    await expect(
      page.locator('ui5-timeline-item[title-text="Session angelegt"]')
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      page.locator('ui5-timeline-item[title-text="Eingereicht"]')
    ).toBeVisible({ timeout: 10_000 });
  });
});
