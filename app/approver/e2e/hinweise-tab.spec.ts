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

test.describe('Hinweise tab', () => {
  test.beforeAll(async ({ request }) => {
    await createAndSubmitSession(request, 'NRB', '808');
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('listitem', { name: /Weiche 808/ }).first()
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('listitem', { name: /Weiche 808/ }).first().click();
    await expect(page.getByText('Abgeleitete TPs')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('tab', { name: /Hinweise/ }).click();
  });

  test('Hinweise tab shows Vorgaben group for agent-default answers', async ({ page }) => {
    await expect(page.getByText(/Gesetzte Vorgaben prüfen/)).toBeVisible({ timeout: 10_000 });
  });

  test('Hinweise tab shows Klärungen group', async ({ page }) => {
    await expect(page.getByText(/Offene Regelwerk-Klärungen/)).toBeVisible({ timeout: 10_000 });
  });

  test('confirming a Vorgabe decrements the count or removes the item', async ({ page }) => {
    await expect(page.getByText(/Gesetzte Vorgaben prüfen/)).toBeVisible({ timeout: 10_000 });

    // Count before confirming
    const beforeText = await page.getByText(/Gesetzte Vorgaben prüfen \(\d+\)/).first().textContent();
    const beforeMatch = beforeText?.match(/\((\d+)\)/);
    const beforeCount = beforeMatch ? parseInt(beforeMatch[1]) : 0;
    expect(beforeCount).toBeGreaterThan(0);

    // Click the first "Bestätigen" button
    await page.getByRole('button', { name: 'Bestätigen' }).first().click();

    // Wait for async reload — either count decrements or item disappears
    await page.waitForTimeout(3_000);

    const afterText = await page.getByText(/Gesetzte Vorgaben prüfen \(\d+\)/).first().textContent();
    const afterMatch = afterText?.match(/\((\d+)\)/);
    const afterCount = afterMatch ? parseInt(afterMatch[1]) : 0;
    expect(afterCount).toBeLessThan(beforeCount);
  });
});
