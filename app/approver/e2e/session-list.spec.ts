import { test, expect, type APIRequestContext } from '@playwright/test';

const BACKEND = 'http://localhost:4004';
const AUTH_INSTANDHALTER = `Basic ${Buffer.from('instandhalter:initial').toString('base64')}`;
const AUTH_APPROVER = `Basic ${Buffer.from('approver:initial').toString('base64')}`;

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

test.describe('session list', () => {
  test.beforeAll(async ({ request }) => {
    await createAndSubmitSession(request, 'NI', '8800');
  });

  test('session list shows submitted sessions from backend', async ({ page }) => {
    await page.goto('/');
    // Header must be visible
    await expect(page.getByTestId('session-list-title')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('session-list-title')).toContainText('Weichenaufnahmen');
    // Session item with "Weiche 8800" text via accessible role
    await expect(
      page.getByRole('listitem', { name: /Weiche 8800/ }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('selecting a session shows detail header with KPI grid', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('listitem', { name: /Weiche 8800/ }).first()
    ).toBeVisible({ timeout: 10_000 });
    await page.getByRole('listitem', { name: /Weiche 8800/ }).first().click();
    // KPI labels must appear in DynamicPageHeader
    await expect(page.getByText('Status').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Abgeleitete TPs')).toBeVisible();
    await expect(page.getByText('Pflichtangaben')).toBeVisible();
    await expect(page.getByText('Gesetzte Vorgaben', { exact: true })).toBeVisible();
    await expect(page.getByText('Fertigmeldung').first()).toBeVisible();
    await expect(page.getByText('Regelwerk-Klärungen', { exact: true })).toBeVisible();
    // Approve button visible for submitted session
    await expect(page.getByRole('button', { name: 'Freigeben' })).toBeVisible();
  });

  test('created/failed session hides Freigeben and Zurückweisen', async ({ page, request }) => {
    // Create + submit a session, then approve it via API (moves to 'created' status).
    // listPendingSessions excludes 'created' sessions, so it won't appear in the list,
    // and neither Freigeben nor Zurückweisen should be visible on the page.
    const approveSid = await createAndSubmitSession(request, 'NI', '8801');
    await request.post(`${BACKEND}/approve/approve`, {
      headers: { 'Content-Type': 'application/json', Authorization: AUTH_APPROVER },
      data: { sessionId: approveSid },
    });

    await page.goto('/');
    // No session in submitted/editing state from that switchNumber is selected.
    // Action buttons must not appear.
    await expect(page.getByRole('button', { name: 'Freigeben' })).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Zurückweisen' })).not.toBeVisible();
  });
});
