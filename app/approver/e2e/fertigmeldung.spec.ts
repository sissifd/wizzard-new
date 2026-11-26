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

test.describe('Fertigmeldung Reiter (flag=0)', () => {
  test.beforeAll(async ({ request }) => {
    // NRB 9200: EWR session, used by both tests
    await createAndSubmitWithDefaults(request, 'NRB', '9200');
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('listitem', { name: /Weiche 9200/ }).first()
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('listitem', { name: /Weiche 9200/ }).first().click();
    await expect(page.getByText('Abgeleitete TPs')).toBeVisible({ timeout: 10_000 });
  });

  test('Fertigmeldung tab shows placeholder when flag is off', async ({ page }) => {
    await page.getByRole('tab', { name: 'Fertigmeldung' }).click();
    await expect(page.getByText(/zweiten Inkrement/)).toBeVisible({ timeout: 5_000 });
  });

  test('Fertigmeldung tab does not show FileUploader when flag is off', async ({ page }) => {
    await page.getByRole('tab', { name: 'Fertigmeldung' }).click();
    // FileUploader is only rendered when VITE_FEATURE_FERTIGMELDUNG=1; in the default build it must be absent.
    await expect(page.locator('ui5-file-uploader')).not.toBeVisible();
  });
});
