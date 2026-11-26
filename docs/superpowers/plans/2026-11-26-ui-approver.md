# UI Approver Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Approver desktop app ("Weichen prüfen und freigeben") exactly to the design handoff, wired to `/approve` and `/wizard` CAP services, reusing `app/shared` from the Instandhalter plan.

**Architecture:** New `app/approver` package in the existing `app/` npm workspace. `app/shared` already provides all types, the WizardApi client, i18n, and all shared UI components — extend, don't duplicate. Main layout: `FlexibleColumnLayout` (3-column: session list → DynamicPage detail → Prüfassistent). New `ApproveApi` module in `app/shared/src/api/`. Session-scoped state (selected session, answers, TPs, Prüfassistent messages). Fertigmeldung tab and "Aus Dokument" flow behind `VITE_FEATURE_FERTIGMELDUNG` flag (2nd increment). Prüfassistent in 1st increment: chip-driven (erklaereTP, pruefeVollstaendigkeit), no free LLM.

**Tech Stack:** React 19, Vite, TypeScript, `@ui5/webcomponents-react` ~2.29.x, theme `sap_horizon`, Vitest, Playwright.

**Spec:** `design/tp-wizard-design/` — binding handoff (same CLAUDE.md, 01-foundations, 04-data-contract, 05-i18n-de.json, 06-acceptance-criteria.md). App 2 spec: `design/tp-wizard-design/03-app-approver.md`.

## Global Constraints

Identical to the Instandhalter plan plus:
- **Stack fixed:** React 19 + Vite + TS; `@ui5/webcomponents-react` **2.29.x** (~2.29.0 for `@ui5/*`). No Tailwind/MUI, no Fiori Elements. Verify versions with `npm view` before install.
- **Theme `sap_horizon`, density Cozy, language `de`.** No `ui5-content-density-compact`.
- **Only `@ui5/webcomponents-react` components** per spec; layout via `div`; chat bubbles from `app/shared`. Component/slot mapping exactly per `03-app-approver.md` §2–§5. **No `Table` for the TP structure — it must be a `Tree` with `TreeItemCustom`.**
- **No hex colors.** Theme params `var(--sap…)` only.
- **All visible texts from `05-i18n-de.json`**, keys 1:1. No hardcoded German.
- **Frontend computes no TPs.** No `ableiten`/`engine`/`forlaMuster` in `app/`.
- **Writes only through explicit actions** (Freigeben, Zurückweisen, Angabe ändern, TP hinzufügen) with confirm dialogs.
- **`VITE_FEATURE_FERTIGMELDUNG`** gates the Fertigmeldung tab content and "Aus Dokument" dialog (button present but non-functional without flag).
- **Exactly one `Emphasized` action per area.** Icon-buttons need `accessibleName` + `tooltip`.

## Review Focus

Five input classes the happy-path E2E won't exercise:

- **Session in `created` or `failed` status selected** → Freigeben/Zurückweisen/TP-hinzufügen buttons absent; detail renders in read-only mode. *(Task 3)*
- **`updateAnswer` returns 400** → `MessageStrip Negative` appears inside the Angabe-ändern Dialog; dialog stays open; TP structure not refreshed. *(Task 5)*
- **Freigeben with open fields** → `MessageStrip Critical` warning inside the approve dialog lists the gaps; Freigeben remains enabled (user can override). *(Task 7)*
- **`optionaleTPs()` returns empty list** → TP-hinzufügen Dialog shows an empty `List` with a placeholder; no crash. *(Task 7)*
- **Prüfassistent chip "Offene Klärungen" when no Klärungen exist** → bot message says "Keine offenen Klärungen" (not an empty bubble or crash). *(Task 8)*

---

### Task 1: Scaffold `app/approver` + smoke test

**Files:**
- Create: `app/approver/package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts`, `playwright.config.ts`
- Modify: `app/package.json` (add `"approver"` to workspaces array)
- Test: `app/approver/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: running app at Vite dev/preview on :5174 (use port 5174 to avoid conflict with Instandhalter on :5173). `main.tsx` same bootstrap as Instandhalter (Assets, setTheme, setLanguage, ThemeProvider, body styles). `ShellBar primaryTitle={t('approver.appTitle')} secondaryTitle={t('approver.appSubtitle')} showNotifications` + `Avatar` initials colorScheme `Accent3`. Vite proxy `/wizard` and `/approve` → `:4004` with Basic auth `approver:initial`. Both in `server.proxy` and `preview.proxy`. Playwright `webServer`: backend `npm start` cwd `../..` FL_MOCK=true + `vite preview` VITE_GALLERY=1 VITE_FEATURE_FERTIGMELDUNG=0 on :5174. Viewport 1440×900.

- [ ] **Step 1: Verify and pin versions.** Same `@ui5/*` 2.29.x as Instandhalter (already installed in `app/instandhalter`, reuse the same pins). Run `npm view @ui5/webcomponents-react version` to confirm latest 2.29.x.
- [ ] **Step 2: Write the failing smoke test** `app/approver/e2e/smoke.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
test('app boots with German ShellBar titles', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Weichen prüfen und freigeben')).toBeVisible();
  await expect(page.getByText('TP-Wizard · Approver')).toBeVisible();
});
```

- [ ] **Step 3: Run → FAIL** (`cd app && npm --prefix approver run e2e -- smoke.spec.ts`).
- [ ] **Step 4: Scaffold** workspace, `package.json`, Vite config, `main.tsx`, `App.tsx` (renders Shell only), `playwright.config.ts`.
- [ ] **Step 5: Run → PASS.**
- [ ] **Step 6: Commit** — `feat(approver): scaffold app/approver workspace with themed shell`.

---

### Task 2: ApproveApi + WizardApi extensions (Vitest)

**Files:**
- Create: `app/shared/src/api/approve-client.ts`, `app/shared/src/api/approve-client.test.ts`
- Modify: `app/shared/src/api/client.ts` — add `loadSessionAnswers(sessionId)` and `loadDerivedTPs(sessionId)` to `WizardApi`; add `loadSessionAnswers`/`loadDerivedTPs` tests to existing `client.test.ts`

**Interfaces:**
- Consumes: `BackendError`, `TP`, `SessionRow` from `types.ts`.
- Produces new types in `types.ts`:
  ```ts
  export interface SessionAnswer { questionId:string; questionText:string; area:string; answer:string; source:string; herkunft:string; beleg:string|null; agentProposal:string|null }
  export interface Vollstaendigkeit { vollstaendig:boolean; fehlendePflicht:{id:string;frage:string;bereich:string}[] }
  export interface ApproveResult { sessionId:string; created:string[];failed:{tpKey:string;error:string}[] }
  export interface ExplainResult { tpKey:string; regel:string; bedingungen:string; ergebnis:string; klaerung:string|null }
  ```
- Produces `ApproveApi` object (fetch base `''`, same-origin via proxy):
  - `listPendingSessions():Promise<SessionRow[]>` — `GET /approve/listPendingSessions()` → parse `.value` as JSON array
  - `pruefeVollstaendigkeit(sessionId):Promise<Vollstaendigkeit>` — `GET /approve/pruefeVollstaendigkeit(sessionId='...')` → parse `fehlendePflicht` from JSON string
  - `updateAnswer(sessionId,questionId,answer,source):Promise<{sessionId:string;questionId:string;tpPreview:TP[]}>` — `POST /approve/updateAnswer` → parse `tpPreview` JSON string
  - `approve(sessionId):Promise<ApproveResult>` — `POST /approve/approve` → parse `created`/`failed` JSON strings
  - `reject(sessionId,reviewComment):Promise<{sessionId:string;status:string;reviewComment:string}>` — `POST /approve/reject`
- Produces `WizardApi` extensions:
  - `loadSessionAnswers(sessionId):Promise<SessionAnswer[]>` — `GET /wizard/SessionAnswers?$filter=session_sessionId eq '${sessionId}'` → `.value`
  - `loadDerivedTPs(sessionId):Promise<TP[]>` — `GET /wizard/DerivedTPs?$filter=session_sessionId eq '${sessionId}'` → `.value`
  - `optionaleTPs(sessionId):Promise<TP[]>` — `GET /wizard/optionaleTPs(sessionId='...')` → parse `.value` JSON string
  - `erklaereTP(sessionId,tpKey):Promise<ExplainResult>` — `GET /wizard/erklaereTP(sessionId='...',tpKey='...')`

- [ ] **Step 1: Write failing tests** (mock global `fetch`; pattern from `client.test.ts`):

```ts
test('listPendingSessions parses JSON-string array from .value', async () => {
  fetchMock({ value: JSON.stringify([{sessionId:'s1',status:'submitted'}]) });
  const rows = await ApproveApi.listPendingSessions();
  expect(rows[0].sessionId).toBe('s1');
});
test('updateAnswer parses tpPreview JSON string', async () => {
  fetchMock({ sessionId:'s', questionId:'q', tpPreview: JSON.stringify([{tpKey:'x'}]) });
  const r = await ApproveApi.updateAnswer('s','q','Ja','thomas-edited');
  expect(r.tpPreview[0].tpKey).toBe('x');
});
test('non-2xx throws BackendError with backend message', async () => {
  fetchMock({ error:{ message:'Validierungsfehler' } }, 400);
  await expect(ApproveApi.approve('s')).rejects.toMatchObject({ status:400, message:'Validierungsfehler' });
});
test('loadDerivedTPs returns TP array from .value', async () => {
  fetchMock({ value:[{tpKey:'NI-----WE---2006ZUBA-'}] });
  const tps = await WizardApi.loadDerivedTPs('s');
  expect(tps[0].tpKey).toBe('NI-----WE---2006ZUBA-');
});
```

- [ ] **Step 2: Run → FAIL** (`npm --prefix app/shared test`).
- [ ] **Step 3: Implement** `approve-client.ts`, extend `client.ts`, add `SessionAnswer`/`Vollstaendigkeit`/`ApproveResult`/`ExplainResult` to `types.ts`.
- [ ] **Step 4: Run → PASS** (all shared Vitest tests including prior 25).
- [ ] **Step 5: Commit** — `feat(approver): add ApproveApi and WizardApi session-loading extensions`.

---

### Task 3: FCL layout + session list + detail header KPIs

**Files:**
- Create: `app/approver/src/state.ts`, `src/components/Shell.tsx`, `src/components/SessionList.tsx`, `src/components/DetailHeader.tsx`, `src/components/SubheaderActions.tsx`; modify `src/App.tsx`
- Test: `app/approver/e2e/session-list.spec.ts`

**Interfaces:**
- Consumes: `ApproveApi.listPendingSessions()`, `WizardApi.loadDerivedTPs()`, `ApproveApi.pruefeVollstaendigkeit()`, `rootKey`, `t`, `StatusTag`; `03` §1–3.
- Produces: `state.ts` holds `{ sessions:SessionRow[], selected:SessionRow|null, tps:TP[], answers:SessionAnswer[], vollstaendigkeit:Vollstaendigkeit|null, assistantMessages:ChatMsg[] }`. `App.tsx` renders `FlexibleColumnLayout` with `layout="TwoColumnsMidExpanded"` (no assistant) / `"ThreeColumnsMidExpanded"` (with assistant). `SessionList` calls `listPendingSessions()` on mount, renders `ListItemGroup headerText={t('approver.groupToReview')}` + `ListItemStandard icon="machine"` per session; click → SELECT_SESSION dispatch. `DetailHeader`: `DynamicPage hidePinButton` with 6 KPI grid per §3.2 (Status Tag, TPs count, Pflichtangaben, Vorgaben, Fertigmeldung, Klärungen). `SubheaderActions`: `Toolbar design="Transparent"` with Freigeben (Emphasized), TP hinzufügen, Zurückweisen (AlwaysOverflow), Prüfassistent (AlwaysOverflow); only shown for `submitted`|`editing` status.

- [ ] **Step 1: Write failing test:**

```ts
test('session list shows submitted sessions from backend', async ({ page }) => {
  // pre-create + submit a session via POST /wizard/createSession + bulkSubmitWithDefaults
  await page.goto('/');
  await expect(page.getByText('Weichenaufnahmen')).toBeVisible();
  await expect(page.getByText(/Weiche \d+ · \w+/)).toBeVisible();
});
test('selecting a session shows detail header with KPI grid', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('listitem').first().click();
  await expect(page.getByText('Status')).toBeVisible();
  await expect(page.getByText('Abgeleitete TPs')).toBeVisible();
  await expect(page.getByText('Pflichtangaben')).toBeVisible();
});
test('created/failed session hides Freigeben and Zurückweisen', async ({ page }) => {
  // use a session already in 'created' status (approve it first via API, then reload)
  // assert that Freigeben button is absent
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** FCL layout, state, SessionList, DetailHeader, SubheaderActions.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(approver): FCL layout, session list, and detail header KPIs`.

---

### Task 4: TP-Struktur Reiter (`TreeItemCustom`)

**Files:**
- Create: `app/approver/src/components/TpTreeApprover.tsx`, `src/components/tabs/TpTab.tsx`; modify `src/App.tsx` (add `TabContainer`)
- Test: `app/approver/e2e/tp-tab.spec.ts`

**Interfaces:**
- Consumes: `tps:TP[]`, `WizardApi.erklaereTP()`, `rootKey`, `suffixOf`, `buildTree`; `03` §3.4 "Reiter TP-Struktur".
- Produces: `TpTreeApprover` renders `Tree` with synthetic root `TreeItem icon="machine"` + per-TP `TreeItemCustom content` slot: flex row — left column „{Suffix} · {tpLabel}" (level-0 bold) + meta line 12px LabelColor; right column `Tag "Neu"` (from new TPs), `Tag "Klärung {nr}"` (when `tp.regel` has a `klaerung`), `Tag` A/O, `Button icon="hint"` tooltip `t('approver.explainTooltip', {regel})` → dispatch `EXPLAIN_TP`. Klärung number comes from a `klaerungNr` lookup: pre-build a `Map<string,number>` keyed on rule number from TPs that have `tp.klaerung` set (Klärung 1, 2, 3 in order of first appearance). **No `Table`.** `TpTab` wraps in a `Card` with legend tags A/O per §3.4.

- [ ] **Step 1: Write failing test** (uses NRB_806 session created+submitted in `beforeAll`):

```ts
test('TP tree renders TreeItemCustom nodes with suffix and meta', async ({ page }) => {
  // select NRB_806 session, click TP-Struktur tab
  await expect(page.getByText('NRB----WE----806 · Weiche, Kreuzungsweiche')).toBeVisible();
  await expect(page.getByText(/ZUBA- · Zungenvorrichtungsbereich/)).toBeVisible();
});
test('hint button on a conditional TP dispatches explain', async ({ page }) => {
  // click the hint button on a TP with isAutomatic=false
  // assert the assistant panel opens with explanation text
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `TpTreeApprover`, `TpTab`, wire `EXPLAIN_TP` to Prüfassistent.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(approver): TP-Struktur Reiter with TreeItemCustom and hint button`.

---

### Task 5: Angaben Reiter + Angabe-ändern Dialog

**Files:**
- Create: `app/approver/src/components/tabs/AnswersTab.tsx`, `src/components/EditAnswerDialog.tsx`
- Test: `app/approver/e2e/answers-tab.spec.ts`

**Interfaces:**
- Consumes: `answers:SessionAnswer[]`, `ApproveApi.updateAnswer()`, `WizardApi.loadEingaben()`, `WizardApi.loadForlaLabels()`, `BackendError`; `03` §3.4 "Reiter Angaben", §5.1.
- Produces: `AnswersTab`: `List` grouped by `area` (catalog order); "Fehlende Pflichtangaben" group first if `vollstaendigkeit.fehlendePflicht.length > 0`; each `ListItemCustom`: question text, value bold, Herkunft `Tag`, edit `Button icon="edit"` only for `submitted`/`editing`. `EditAnswerDialog`: controls per `answerType` (same 5 types as Instandhalter AnswerBar — reuse that logic); `MessageStrip Information` "Die TP-Struktur wird nach dem Ändern aus dem Regelwerk neu abgeleitet."; on `BackendError` → `MessageStrip Negative`; on success → dispatch `ANSWER_UPDATED` (reload tps+answers), Toast `t('approver.toastEdited', {delta})`.

- [ ] **Step 1: Write failing test:**

```ts
test('answers tab shows grouped answers with herkunft tags', async ({ page }) => {
  // select submitted session, click Angaben tab
  await expect(page.getByText('Grunddaten')).toBeVisible();
  await expect(page.getByText('Radius')).toBeVisible();
});
test('invalid value in edit dialog shows MessageStrip Negative, dialog stays', async ({ page }) => {
  // click edit on a Menge field, enter 'abc', click Übernehmen
  await expect(page.getByRole('dialog')).toBeVisible();
  // MessageStrip Negative visible inside dialog
});
test('valid edit updates the answer and shows toast with TP delta', async ({ page }) => {
  // edit zgv_vsfa Ja→Nein, confirm
  await expect(page.getByText(/Angabe geändert/)).toBeVisible();
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `AnswersTab`, `EditAnswerDialog`.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(approver): Angaben Reiter and Angabe-ändern Dialog`.

---

### Task 6: Hinweise Reiter (Vorgaben + Klärungen)

**Files:**
- Create: `app/approver/src/components/tabs/HinweiseTab.tsx`
- Test: `app/approver/e2e/hinweise-tab.spec.ts`

**Interfaces:**
- Consumes: `answers:SessionAnswer[]` (filter `source==='agent-default'`), `tps:TP[]` (filter `tp.klaerung` via backend `erklaereTP` or catalog), `ApproveApi.updateAnswer()`; `03` §3.4 "Reiter Hinweise".
- Produces: `HinweiseTab`: two `ListItemGroup`s: "Gesetzte Vorgaben prüfen ({k})" and "Offene Regelwerk-Klärungen ({k})". Vorgaben: `ListItemCustom icon="message-information"` + "Bestätigen" button → `updateAnswer(source='human-confirmed')` → remove from list, decrement count. Klärungen: `ListItemStandard icon="message-warning" wrappingType="Normal"` with Klärungstext from `tp.klaerung` (populated on `Regeln` via `erklaereTP`). Both groups render empty when no items (no crash — Review Focus #5 analogous).

- [ ] **Step 1: Write failing test:**

```ts
test('Hinweise tab shows Vorgaben group for agent-default answers', async ({ page }) => {
  // use a session submitted via bulkSubmitWithDefaults (all agent-default)
  // click Hinweise tab
  await expect(page.getByText(/Gesetzte Vorgaben prüfen/)).toBeVisible();
});
test('confirming a Vorgabe removes it from the list', async ({ page }) => {
  const before = await page.getByText(/Gesetzte Vorgaben prüfen \((\d+)\)/).textContent();
  await page.getByRole('button', { name: 'Bestätigen' }).first().click();
  // count decrements
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `HinweiseTab`.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(approver): Hinweise Reiter with Vorgaben confirm and Klärungen`.

---

### Task 7: Freigeben + Zurückweisen + TP hinzufügen

**Files:**
- Create: `app/approver/src/components/ApproveDialog.tsx`, `src/components/RejectDialog.tsx`, `src/components/AddTpDialog.tsx`
- Test: `app/approver/e2e/actions.spec.ts`

**Interfaces:**
- Consumes: `ApproveApi.approve()`, `ApproveApi.reject()`, `ApproveApi.updateAnswer()`, `WizardApi.optionaleTPs()`, `ProgressDialog` from shared; `03` §5.2–5.4.
- Produces:
  - `ApproveDialog`: §5.4 — text "{n} TPs unter {rootKey}", open-warning `MessageStrip Critical` listing gaps (fehlende Pflichtangaben, unbestätigte Vorgaben, Klärungen, Fertigmeldung), "Freigeben" (Emphasized) → `approve()` → `ProgressDialog` with 4 steps: "TP-Struktur validieren", "Status prüfen", "TPs per Bulk anlegen ({n})", "Status setzen" → on success: `MessageStrip Positive`, session status `created`, buttons hidden.
  - `RejectDialog`: §5.3 — `TextArea` prefilled, `reject()` → session `editing`, `MessageStrip Negative` in detail.
  - `AddTpDialog`: §5.2 — `optionaleTPs()` → list of candidates; select one → `updateAnswer(questionId,'Ja','thomas-edited')` → new TPs appear with "Neu". Empty list → empty `List` with no crash (Review Focus #4).

- [ ] **Step 1: Write failing tests:**

```ts
test('Freigeben dialog shows open-warning when fields missing', async ({ page }) => {
  // use a session without all answers (empty session submitted)
  await page.getByRole('button', { name: 'Freigeben' }).click();
  // MessageStrip Critical visible with warning
});
test('approving a fully answered session triggers progress dialog → status created', async ({ page }) => {
  // NRB_806 bulkSubmitWithDefaults session
  await page.getByRole('button', { name: 'Freigeben' }).click();
  await page.getByRole('button', { name: 'Freigeben' }).last().click(); // dialog confirm
  await expect(page.getByText(/Write-Back abgeschlossen/)).toBeVisible({ timeout: 15000 });
});
test('reject sets session to editing and shows Negative strip', async ({ page }) => {
  await page.getByRole('button', { name: 'Zurückweisen' }).click();
  await page.locator('ui5-textarea').fill('Radius fehlt');
  await page.getByRole('button', { name: 'Zurückweisen' }).last().click();
  await expect(page.getByText('Zur Korrektur zurückgegeben')).toBeVisible();
});
test('TP hinzufügen with empty optionaleTPs shows empty list no crash', async ({ page }) => {
  // use a session where all JaNein fields are Ja
  await page.getByRole('button', { name: 'TP hinzufügen' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** all three dialogs.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(approver): Freigeben, Zurückweisen, and TP-hinzufügen dialogs`.

---

### Task 8: Prüfassistent sidebar + Verlauf Reiter

**Files:**
- Create: `app/approver/src/components/AssistantPanel.tsx`, `src/components/tabs/VerlaufTab.tsx`
- Modify: `src/App.tsx` (wire FCL end column), `src/state.ts` (ADD_ASSISTANT_MSG, EXPLAIN_TP → triggers erklaereTP → pushes bot message)
- Test: `app/approver/e2e/assistant.spec.ts`

**Interfaces:**
- Consumes: `WizardApi.erklaereTP()`, `ApproveApi.pruefeVollstaendigkeit()`, `ChatBubble` from shared; `03` §4, §6.
- Produces: `AssistantPanel`: `Bar design="Header"` with `Avatar XS icon="ai" Accent10` + `Title H5` "Prüfassistent" + close button → `TwoColumnsMidExpanded`. Bot greeting on session select: summary of TPs + completeness (from `pruefeVollstaendigkeit`). 3 chip buttons: "Sind alle Pflicht-TPs erfasst?" → `pruefeVollstaendigkeit()` → bot reply; "Welche Werte sind Vorgaben?" → list from `answers` where `source==='agent-default'`; "Offene Klärungen" → list from tps with klaerung or empty message (Review Focus #5). Explain from hint button (EXPLAIN_TP) → `erklaereTP()` → bot reply with Regel/Bedingung/Klärung. Free-text: placeholder "z. B. Warum gibt es ZUBA-WA-02UEG-?" — in 1st increment, respond with "Freitext-Fragen sind im zweiten Inkrement verfügbar." `VerlaufTab`: `Timeline` with one `TimelineItem` per timestamp in session (`createdAt` "Session angelegt", `submittedAt` "Eingereicht", `approvedAt` "Freigegeben") — only non-null timestamps shown.

- [ ] **Step 1: Write failing tests:**

```ts
test('selecting a session opens assistant with greeting', async ({ page }) => {
  await page.getByRole('listitem').first().click();
  await page.getByRole('button', { name: 'Prüfassistent' }).click();
  await expect(page.getByText(/TPs abgeleitet/)).toBeVisible();
});
test('chip Offene Klärungen responds even with no Klärungen', async ({ page }) => {
  // session with no klaerung fields
  await page.getByRole('button', { name: 'Offene Klärungen' }).click();
  await expect(page.getByText(/Keine offenen Klärungen/)).toBeVisible();
});
test('Verlauf tab shows Timeline with event timestamps', async ({ page }) => {
  await page.getByText('Verlauf').click();
  await expect(page.getByText(/Eingereicht/)).toBeVisible();
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `AssistantPanel`, `VerlaufTab`, wire FCL third column.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(approver): Prüfassistent sidebar and Verlauf Reiter`.

---

### Task 9: Fertigmeldung Reiter skeleton + acceptance check

**Files:**
- Create: `app/approver/src/components/tabs/FertigmeldungTab.tsx`; modify `app/approver/playwright.config.ts` (add `VITE_FEATURE_FERTIGMELDUNG: '0'` as default, add a separate test project config with flag=1 for Fertigmeldung tests)
- Test: `app/approver/e2e/fertigmeldung.spec.ts`, `app/approver/e2e/acceptance.spec.ts`

**Interfaces:**
- Consumes: `03` §3.4 "Reiter Fertigmeldung", §5.5; `VITE_FEATURE_FERTIGMELDUNG` flag.
- Produces: `FertigmeldungTab` (always rendered but flag-gated content): without flag → `MessageStrip Information` "PDF-Abgleich ist im zweiten Inkrement verfügbar." With flag → full layout: Erklärtext + `FileUploader accept=".pdf"` + Datei-Kachel + "Text extrahieren und abgleichen" (Emphasized, calls `ProgressDialog` "Fertigmeldung abgleichen" — mock-port with simulated steps, no real PDF parsing in Inkrement 1). Prod build without flag: tab renders but shows only the MessageStrip. Run the full acceptance check per `design/tp-wizard-design/06-acceptance-criteria.md` — Approver section — in `acceptance.spec.ts`; fix any failures before committing.

- [ ] **Step 1: Write failing tests** (flag=0 path):

```ts
test('Fertigmeldung tab shows placeholder when flag is off', async ({ page }) => {
  await page.getByText('Fertigmeldung').click();
  await expect(page.getByText(/zweiten Inkrement/)).toBeVisible();
});
```

Then run acceptance spec against the full Approver app — record all results.

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `FertigmeldungTab`, then run the acceptance check and fix any failures.
- [ ] **Step 4: Run → PASS** (all E2E + acceptance check).
- [ ] **Step 5: Commit** — `feat(approver): Fertigmeldung Reiter skeleton and acceptance check pass`.

---

## Self-Review

**Spec coverage:**
- §1 Layout (FCL 3-col/2-col) → Task 3 ✓
- §2 Liste → Task 3 ✓
- §3 DynamicPage + KPIs + actions → Tasks 3/7 ✓
- §3.4 Reiter TP-Struktur (TreeItemCustom, no Table) → Task 4 ✓
- §3.4 Reiter Angaben + Ändern-Dialog → Task 5 ✓
- §3.4 Reiter Fertigmeldung → Task 9 ✓
- §3.4 Reiter Hinweise → Task 6 ✓
- §3.4 Reiter Verlauf → Task 8 ✓
- §4 Prüfassistent → Task 8 ✓
- §5.1–5.5 Dialoge → Tasks 5/7/9 ✓
- §6 Assistent-Antworten → Task 8 ✓
- 06 Acceptance criteria Approver → Task 9 ✓

**Review Focus coverage:**
- `created`/`failed` hides actions → Task 3 test "created/failed hides Freigeben" ✓
- `updateAnswer` 400 → Task 5 test "invalid value shows MessageStrip, dialog stays" ✓
- Freigeben with open fields → Task 7 test "open-warning MessageStrip" ✓
- `optionaleTPs` empty → Task 7 test "empty list no crash" ✓
- Klärungen chip when none → Task 8 test "Offene Klärungen responds even with no Klärungen" ✓

**ApproveApi dependency:** Task 2 (API) before Task 3 (screens) — correct ordering. `app/shared` already has all types from the Instandhalter plan; this plan adds `SessionAnswer`, `Vollstaendigkeit`, `ApproveResult`, `ExplainResult` and extends the existing clients.

**No WizardAgentService wiring for the Prüfassistent:** The free-form LLM chat via A2A is deferred — the assistant in this plan is deterministic (chip-driven backend calls). This is an intentional simplification noted in the Architecture section.
