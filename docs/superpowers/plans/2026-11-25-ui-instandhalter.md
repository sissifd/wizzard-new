# UI Instandhalter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Instandhalter tablet app ("Weiche aufnehmen") exactly to the design handoff, wired to the existing `/wizard` CAP service, with a shared UI package that the later Approver plan extends.

**Architecture:** A self-contained npm-workspace root under `app/` (isolated from the CAP project) holding `app/shared` (i18n, typed API client, pure TP/phase logic, presentational UI5-WC-React components) and `app/instandhalter` (React 19 + Vite + TS). Pure logic is TDD'd with Vitest; screens are proven with Playwright E2E against the real `cds watch` backend (SQLite + `FL_MOCK=true` + mocked auth). The frontend never computes TPs or the next question — both come from the backend.

**Tech Stack:** React 19, Vite, TypeScript, `@ui5/webcomponents-react` ~2.29.x (+ `-base`/`-fiori`/`-icons`), theme `sap_horizon`, Vitest, Playwright, `@testing-library/react` (jsdom, pure render only).

**Spec:** `design/tp-wizard-design/` — binding handoff. Read order and precedence per `design/tp-wizard-design/CLAUDE.md`. This plan implements apps #1 (Instandhalter) only; `app/shared` is created here and extended by the later Approver plan.

## Global Constraints

Copied from `design/tp-wizard-design/CLAUDE.md` and `01-foundations.md` — every task's requirements include these:

- **Stack fixed:** React 19 + Vite + TS; `@ui5/webcomponents-react` **2.29.x** with `@ui5/webcomponents`/`-fiori`/`-icons`/`-base` **~2.29.0** (verify with `npm view <pkg> version` before pinning). No Tailwind/MUI, no Fiori Elements, no custom button/tag set.
- **Theme `sap_horizon`, density Cozy, language `de`.** Do not set `ui5-content-density-compact`.
- **Only `@ui5/webcomponents-react` components** from the specs; own elements only for layout (`div` flex/grid) and chat bubbles. Component/slot mapping exactly per `02-app-instandhalter.md` §2.
- **No hex colors** — theme params `var(--sap…)` only (allowed list in `01-foundations.md` §2). Spacing scale 4/6/8/10/12/14/16/24 px. Card radius 12, inner tiles 8. Font sizes only 11/12/13/14/15/16/20/22/24.
- **All visible texts from `05-i18n-de.json`**, keys 1:1; `{param}` interpolation. No English UI text, no invented wording. Technical keys/IDs may stay as-is.
- **Exactly one `Emphasized` action per area.** Status always a `Tag` with design + text (`04-data-contract.md` §3). Icon-buttons need `accessibleName` and `tooltip`.
- **The frontend computes no TPs and no next question.** No `ableiten`/`engine`/`forlaMuster` in `app/`. TP structure from `getTPPreview`/`submitAnswer.tpPreview`/`DerivedTPs`; next question from `getNextQuestion`/`submitAnswer.nextQuestion`.
- **Writes only through explicit actions** (buttons, with confirm dialog for Einreichen).
- **Only EWR has a Regelwerk**; non-EWR shows the backend hint and 0 TPs.
- **PDF/`applyDocumentValues`** is 2nd increment — not in this app (Approver-only, feature-flagged). `FEATURE_DEMO_GOLDEN` gates the Demo button.
- **CLAUDE.md (repo):** import only from `@sap/cds` facade on the backend; do not touch `srv/`, `db/`, `Regelwerk/`. Use `node_modules/.bin` tools.

## Review Focus

Inputs the spec implies but the happy-path screen tests do not exercise — each pinned to a task:

- **Backend unreachable / 5xx on createSession or submitAnswer** → user sees an error (error bubble or MessageStrip), not a blank screen or a silent no-op. The design only specifies 400 validation errors; network/5xx is unspecified but will happen. *(Task 3 — api client surfaces a typed error; Task 7 — renders it as an error bubble.)*
- **Non-EWR grundbauform (EWL)** → `MessageStrip Critical` with the backend hint, 0 TPs, no tree. *(Task 6)*
- **Invalid answer value (e.g. `abc` for radius)** → error bubble with the exact backend text, question card stays. *(Task 7)*
- **`nextQuestion == null` but open Pflichtangaben > 0 or TPs == 0** → "Einreichen" stays disabled (ready requires open==0 AND tps>0). *(Task 8)*
- **User with no sessions opens "Meine Weichen"** → both groups render empty, no crash. *(Task 9)*

---

### Task 1: Workspace scaffold, bootstrap, dev/E2E harness

**Files:**
- Create: `app/package.json` (workspace root: `"workspaces": ["shared", "instandhalter"]`, private), `app/.gitignore` (`**/node_modules`, `**/dist`, `**/test-results`, `**/playwright-report`)
- Create: `app/shared/package.json` (name `@tpw/shared`, `"type": "module"`, exports `./*`)
- Create: `app/shared/src/i18n/de.json` (verbatim copy of `design/tp-wizard-design/05-i18n-de.json`)
- Create: `app/instandhalter/package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/components/Shell.tsx`, `playwright.config.ts`
- Test: `app/instandhalter/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: a running app at Vite preview (`http://localhost:4173`) that proxies `/wizard/**` → `http://localhost:4004` injecting `Authorization: Basic base64('instandhalter:initial')` (dev/E2E only). `main.tsx` imports `@ui5/webcomponents-react/dist/Assets.js`, `setTheme('sap_horizon')`, `await setLanguage('de')`, wraps `<App/>` in `ThemeProvider`, sets body styles per `01-foundations.md` §1. `Shell` renders `ShellBar primaryTitle={t('instandhalter.appTitle')} secondaryTitle={t('instandhalter.appSubtitle')} showNotifications` + profile `Avatar initials colorScheme="Accent6"`.
- `playwright.config.ts` `webServer` (array): (1) backend `command: 'npm start'` with `cwd: '../..'`, `env: { FL_MOCK:'true' }`, `url: 'http://localhost:4004'`; (2) `command: 'npm run preview'` (vite preview, `cwd: '.'`), `url: 'http://localhost:4173'`. `use.viewport = { width:1194, height:834 }`.

- [ ] **Step 1: Verify and pin versions.** `npm view @ui5/webcomponents-react version`, same for `@ui5/webcomponents`, `-fiori`, `-icons`, `-base`, `react`, `vite`, `@playwright/test`, `vitest`. Pin `@ui5/*` to the latest `2.29.x`.
- [ ] **Step 2: Write the failing smoke test** `app/instandhalter/e2e/smoke.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
test('app boots with German ShellBar titles', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Weiche aufnehmen')).toBeVisible();
  await expect(page.getByText('TP-Wizard · Instandhalter')).toBeVisible();
});
```

- [ ] **Step 3: Run it → FAIL** (`cd app && npm install && npm --prefix instandhalter run e2e -- smoke.spec.ts`). Expected: fails — nothing serves yet / titles absent.
- [ ] **Step 4: Scaffold** the workspace, both package.json files, Vite config (dev + preview `proxy` both set), `main.tsx` bootstrap, `App` rendering `Shell`, the i18n JSON copy. Add an `e2e` script (`playwright test`) and `preview`/`dev`/`build` scripts to `app/instandhalter/package.json`.
- [ ] **Step 5: Run smoke → PASS.**
- [ ] **Step 6: Commit** — `feat(ui): scaffold instandhalter app workspace with themed shell`.

---

### Task 2: Shared pure TP/phase logic (Vitest)

**Files:**
- Create: `app/shared/src/api/types.ts`, `app/shared/src/domain/tp.ts`, `app/shared/src/domain/phase.ts`
- Test: `app/shared/src/domain/tp.test.ts`, `app/shared/src/domain/phase.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type AnswerType = 'Menge'|'Zahl'|'Text'|'JaNein'|'Auswahl'|'Einbauorte';
  export interface Question { id:string; area:string; areaName:string; text:string; answerType:AnswerType; options:string[]; required:boolean; isAutomatic:boolean; erlaeuterung:string|null }
  export interface TP { tpKey:string; posNr:string; tpLabel:string; area:string; level:number; parentTpKey:string|null; isAutomatic:boolean; planergruppe:string; klassen:string; regel:number|null; muster:string }
  export interface SessionRow { sessionId:string; ds100:string; switchNumber:string; basicForm:string; status:string; derivedTPCount:number; createdAt:string; submittedAt:string|null; approvedAt:string|null; reviewComment:string|null; createdBy:string }
  export type Phase = 'new'|'interview'|'ready'|'submitted';
  export interface TreeNode { tp:TP; children:TreeNode[] }
  ```
- Produces (`tp.ts`): `rootKey(ds100:string, switchNumber:string):string`; `suffixOf(tpKey:string):string`; `buildTree(tps:TP[]):TreeNode[]`; `kpiCounts(tps:TP[], openCount:number):{total:number;a:number;o:number;open:number}`; `newSuffixes(prev:TP[], next:TP[]):string[]`.
- Produces (`phase.ts`): `phaseOf(a:{hasSession:boolean; nextQuestion:Question|null; openCount:number; tpCount:number; submitted:boolean}):Phase`.

- [ ] **Step 1: Write failing tests.** Pin the exact decisions:

```ts
// tp.test.ts
test('rootKey pads ds100 to 7 with dashes + WE + number right-aligned to 7', () => {
  expect(rootKey('NI','2006')).toBe('NI-----WE---2006');
  expect(rootKey('NRB','806')).toBe('NRB----WE----806');
});
test('suffixOf returns tpKey from index 16', () => {
  expect(suffixOf('NI-----WE---2006ZUBA-VE-01')).toBe('ZUBA-VE-01');
});
test('kpiCounts splits automatic vs optional', () => {
  const tps=[{isAutomatic:true},{isAutomatic:true},{isAutomatic:false}] as any;
  expect(kpiCounts(tps,2)).toEqual({total:3,a:2,o:1,open:2});
});
test('newSuffixes returns suffixes present in next but not prev', () => {
  const p=[{tpKey:'NI-----WE---2006ZUBA-'}] as any;
  const n=[{tpKey:'NI-----WE---2006ZUBA-'},{tpKey:'NI-----WE---2006ZUBA-VE-01'}] as any;
  expect(newSuffixes(p,n)).toEqual(['ZUBA-VE-01']);
});
test('buildTree nests by parentTpKey, roots are parentTpKey null', () => { /* 1 root + 1 child → one TreeNode with one child */ });
// phase.test.ts
test('no session → new', () => { expect(phaseOf({hasSession:false,nextQuestion:null,openCount:0,tpCount:0,submitted:false})).toBe('new'); });
test('session with nextQuestion → interview', () => { expect(phaseOf({hasSession:true,nextQuestion:{} as any,openCount:1,tpCount:16,submitted:false})).toBe('interview'); });
test('no nextQuestion, open 0, tps>0 → ready', () => { expect(phaseOf({hasSession:true,nextQuestion:null,openCount:0,tpCount:25,submitted:false})).toBe('ready'); });
test('no nextQuestion but open>0 → interview (not ready)', () => { expect(phaseOf({hasSession:true,nextQuestion:null,openCount:2,tpCount:16,submitted:false})).toBe('interview'); });
test('submitted flag → submitted', () => { expect(phaseOf({hasSession:true,nextQuestion:null,openCount:0,tpCount:25,submitted:true})).toBe('submitted'); });
```

- [ ] **Step 2: Run → FAIL** (`npm --prefix app/shared test` — add a `test: vitest run` script).
- [ ] **Step 3: Implement** `types.ts`, `tp.ts`, `phase.ts`. `rootKey = ds100.padEnd(7,'-') + 'WE' + switchNumber.padStart(7,'-')`. `buildTree`: group by `parentTpKey`, roots = `parentTpKey == null`, preserve backend order.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(ui): add shared TP and phase logic`.

---

### Task 3: Typed API client over `/wizard` (Vitest + mocked fetch)

**Files:**
- Create: `app/shared/src/i18n/index.ts`, `app/shared/src/api/client.ts`, `app/shared/src/api/errors.ts`
- Test: `app/shared/src/i18n/i18n.test.ts`, `app/shared/src/api/client.test.ts`

**Interfaces:**
- Consumes: `types.ts` (Task 2).
- Produces (`i18n/index.ts`): `t(key:string, params?:Record<string,string|number>):string` — dotted lookup in `de.json`, replaces `{name}` tokens; missing key returns the key.
- Produces (`errors.ts`): `class BackendError extends Error { status:number; constructor(status:number, message:string) }`.
- Produces (`client.ts`): a `WizardApi` object (fetch base `''`, same-origin via proxy). Methods, all rejecting with `BackendError` on non-2xx (parsing CAP's `error.message`):
  - `createSession(ds100,switchNumber,basicForm):Promise<{sessionId:string}>`
  - `submitAnswer(sessionId,questionId,answer,source):Promise<{nextQuestion:Question|null; tpPreview:TP[]}>` (parses the JSON-string fields; `"null"`/`null` → `null`)
  - `getNextQuestion(sessionId):Promise<Question|null>`
  - `getTPPreview(sessionId):Promise<TP[]>`
  - `getOpenFields(sessionId):Promise<string[]>`
  - `submitSession(sessionId):Promise<{sessionId:string}>`
  - `listMySessions():Promise<SessionRow[]>` (`GET /wizard/Sessions`, returns `.value`)
  - `loadEingaben():Promise<Map<string,{vorgabe:string|null; werte:string|null}>>` (`GET /wizard/Eingaben?$select=ID,vorgabe,werte`, cached)
  - `loadForlaLabels():Promise<Map<string,string>>` (`GET /wizard/ForlaPlaetze?$select=muster,bezeichnung`, cached, muster→bezeichnung)

- [ ] **Step 1: Write failing tests** (mock global `fetch`):

```ts
test('t interpolates params', () => { expect(t('instandhalter.toastSubmitted',{count:25})).toBe('Eingereicht · 25 TPs'); });
test('t returns key when missing', () => { expect(t('nope.nope')).toBe('nope.nope'); });
test('submitAnswer parses JSON-string nextQuestion and tpPreview', async () => {
  fetchMock({ nextQuestion: JSON.stringify({id:'radius',answerType:'Zahl',options:[],required:false}), tpPreview: JSON.stringify([{tpKey:'x'}]) });
  const r = await WizardApi.submitAnswer('s','q','1','human-confirmed');
  expect(r.nextQuestion?.id).toBe('radius'); expect(r.tpPreview).toHaveLength(1);
});
test('submitAnswer maps null nextQuestion', async () => { fetchMock({ nextQuestion:'null', tpPreview:'[]' }); expect((await WizardApi.submitAnswer('s','q','1','x')).nextQuestion).toBeNull(); });
test('non-2xx throws BackendError with backend message', async () => {
  fetchMock({ error:{ message:'"abc" ist ungültig für radius: erwartet eine Zahl' } }, 400);
  await expect(WizardApi.submitAnswer('s','radius','abc','human-confirmed')).rejects.toMatchObject({ status:400 });
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** `i18n/index.ts`, `errors.ts`, `client.ts`. OData function calls use the `GET /wizard/fn(arg='...')` form; actions use `POST`. Unwrap action `value` where CAP wraps scalar returns.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(ui): add i18n helper and typed wizard API client`.

---

### Task 4: Shared presentational components (Playwright harness)

**Files:**
- Create: `app/shared/src/ui/Card.tsx`, `KpiTile.tsx`, `ChatBubble.tsx`, `StatusTag.tsx`, `AOTag.tsx`, `ProgressDialog.tsx`
- Create: `app/instandhalter/src/dev/Gallery.tsx` + dev route `/_gallery` (only when `import.meta.env.DEV` or a `VITE_GALLERY` flag)
- Test: `app/instandhalter/e2e/components.spec.ts`

**Interfaces:**
- Consumes: i18n `t` (Task 3), theme params (`01-foundations.md` §2).
- Produces:
  - `Card({title?, subtitle?, children})` — §4.1 (radius 12, header border).
  - `KpiTile({label, value, tone?})` — §4.2; `tone` sets value color for the open-Pflicht KPI (`critical`|`positive`|`neutral`).
  - `ChatBubble({kind:'bot'|'user'|'ack'|'error'|'done', children})` — §4.4 colors/radii; `ack` renders without a bubble (13px LabelColor).
  - `StatusTag({status})` — maps `WizardSession.status`/phase → `Tag design` + text per `04-data-contract.md` §3 and `05-i18n-de.json` `status.*`.
  - `AOTag({automatic:boolean, isNew?:boolean})` — A→`Information`, O→`Set2 colorScheme=6`, new→`Positive`; `hideStateIcon`.
  - `ProgressDialog({open, title, steps:{text:string; tech:string; state:'done'|'running'|'pending'}[], onClose})` — §4.5.

- [ ] **Step 1: Write failing test** `components.spec.ts` against `/_gallery`:

```ts
test('StatusTag renders German status text with correct design', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('status-draft')).toHaveText('Entwurf');
  await expect(page.getByTestId('status-ready')).toHaveText('Bereit zum Einreichen');
});
test('AOTag shows A and O', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('ao-a')).toHaveText('A');
  await expect(page.getByTestId('ao-o')).toHaveText('O');
});
test('error ChatBubble renders its text', async ({ page }) => {
  await page.goto('/_gallery');
  await expect(page.getByTestId('bubble-error')).toContainText('Fehler');
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** the components and a `Gallery` that renders every variant with `data-testid`s used above. No hex; theme params only.
- [ ] **Step 4: Run → PASS.** Then grep gate: `! grep -rE "#[0-9a-fA-F]{3,6}" app/shared/src/ui` (allow none).
- [ ] **Step 5: Commit** — `feat(ui): add shared UI5 presentational components`.

---

### Task 5: Instandhalter layout + empty state (phase `new`)

**Files:**
- Create: `app/instandhalter/src/state.ts` (session reducer/store), `src/components/SubheaderBar.tsx`, `src/components/ChatPanel.tsx`, `src/components/StartForm.tsx`, `src/components/TpPanel.tsx`; modify `src/App.tsx`
- Test: `app/instandhalter/e2e/empty-state.spec.ts`

**Interfaces:**
- Consumes: Task 2–4; `02-app-instandhalter.md` §1–3, §6.
- Produces: `state.ts` holds `{ phase, session:SessionRow|null, question:Question|null, tps:TP[], openFields:string[], messages:ChatMsg[] }` and actions used by later tasks (`START_SESSION`, `ANSWERED`, `SUBMITTED`). App renders two-column layout (chat 480px fixed + flex struktur), stacked under 1024px. `SubheaderBar`: `Title H4` = `t('instandhalter.newSwitch')` + `StatusTag` draft; `endContent` "Meine Weichen" (`icon=inbox`) + "Einreichen" (`Emphasized icon=paper-plane disabled`). `TpPanel` phase `new`: KPIs `–`, key line `t('instandhalter.noSwitchYet')`, `IllustratedMessage name="SimpleEmptyList"`. `ChatPanel` phase `new`: greeting bot bubble + `StartForm`.

- [ ] **Step 1: Write failing test:**

```ts
test('start state matches design', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Neue Weiche')).toBeVisible();
  await expect(page.getByTestId('status-tag')).toHaveText('Entwurf');
  await expect(page.getByRole('button', { name: 'Einreichen' })).toBeDisabled();
  await expect(page.getByText('Noch keine Weiche angelegt')).toBeVisible();
  await expect(page.getByText(/Hallo! Ich lege mit dir/)).toBeVisible();
  await expect(page.getByLabel('Betriebsstelle')).toBeVisible();
  await expect(page.getByLabel('Weichennummer')).toBeVisible();
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** layout, state store, SubheaderBar, ChatPanel greeting + StartForm (grid per §2: ds100 + switchNumber side by side, basicForm full width with EWR/EWL options), TpPanel empty state.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(ui): instandhalter empty state and layout`.

---

### Task 6: createSession → KPIs, tree, first question; EWL guard

**Files:**
- Create: `app/instandhalter/src/components/QuestionCard.tsx`, `src/components/TpTree.tsx`
- Modify: `src/components/TpPanel.tsx`, `src/components/StartForm.tsx`, `src/state.ts`
- Test: `app/instandhalter/e2e/create-session.spec.ts`

**Interfaces:**
- Consumes: `WizardApi.createSession/getTPPreview/getNextQuestion/getOpenFields`, `buildTree`, `kpiCounts`, `rootKey`, `suffixOf`; `02` §6–7.
- Produces: "Weiche anlegen" calls `createSession` then loads tpPreview+nextQuestion+openFields, transitions to phase `interview`, sets Subheader title `t('instandhalter.switchTitle',{switchNumber,ds100})` + StatusTag `open`. `TpTree`: synthetic root `TreeItem icon="machine" text="{rootKey} · {t('common.rootLabel')}"`, level 0 `org-chart`, level ≥1 `wrench`, `additionalText` A/O, expanded through level 1. `QuestionCard` renders `nextQuestion` per §2 (area tag, "für TPs nötig"/"Stammdatum" tag, text 15px, vorgabe hint from `loadEingaben`). EWL → `TpPanel` shows `MessageStrip Critical` with the backend hint, 0 TPs.

- [ ] **Step 1: Write failing test** (uses real backend, NI/2006/EWR deterministic):

```ts
test('NI/2006/EWR creates 16 TPs and asks radius', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('2006');
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByTestId('status-tag')).toHaveText('In Erfassung');
  await expect(page.getByTestId('kpi-total')).toHaveText('16');
  await expect(page.getByText('NI-----WE---2006 · Weiche, Kreuzungsweiche')).toBeVisible();
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();
  await expect(page.getByText('Grunddaten')).toBeVisible();
});
test('EWL shows Critical MessageStrip and no TPs', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Betriebsstelle').fill('NI');
  await page.getByLabel('Weichennummer').fill('9999');
  await page.getByTestId('basicform-select').click(); // choose EWL
  await page.getByText('EWL – einfache Weiche links (noch kein Regelwerk)').click();
  await page.getByRole('button', { name: 'Weiche anlegen' }).click();
  await expect(page.getByText(/liegt noch kein Regelwerk vor/)).toBeVisible();
  await expect(page.getByTestId('kpi-total')).toHaveText('0');
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** create flow, QuestionCard, TpTree, KPI rendering, EWL guard.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(ui): create session with live KPIs, tree, and first question`.

---

### Task 7: Answer bar, submitAnswer, ack diff, validation errors

**Files:**
- Create: `app/instandhalter/src/components/AnswerBar.tsx`, `src/components/ChatInput.tsx`
- Modify: `src/components/ChatPanel.tsx`, `src/state.ts`
- Test: `app/instandhalter/e2e/answer-flow.spec.ts`

**Interfaces:**
- Consumes: `WizardApi.submitAnswer`, `newSuffixes`, `loadEingaben` (vorgabe → emphasized), `loadForlaLabels` (Einbauorte labels); `02` §4–5, `BackendError` (Task 3).
- Produces: `AnswerBar` renders controls per `answerType` (§4): JaNein/Auswahl/Menge buttons (vorgabe button `Emphasized`), Zahl/Text input, Einbauorte checkbox grid + "Keine" + "Auswahl übernehmen ({n})". On send: push user bubble (normalized value), call `submitAnswer`; on success push `ack` (`t('instandhalter.ackNew'/'ackNewOne'/'ackNone')` from `newSuffixes`, max 4 then `…`) and update tree/KPIs with "Neu" flags; on `BackendError` push `error` bubble with `err.message`, keep the question. `ChatInput`: microphone button (no-op, tooltip `t('common.speech')`), input, send (Emphasized paper-plane); Enter sends.

- [ ] **Step 1: Write failing test:**

```ts
async function createNI2006(page){ /* reuse Task 6 steps */ }
test('invalid radius shows backend error bubble, question stays', async ({ page }) => {
  await createNI2006(page);
  await page.getByPlaceholder('Wert eingeben').fill('abc');
  await page.getByRole('button', { name: 'Senden' }).click();
  await expect(page.getByTestId('bubble-error')).toContainText('ist ungültig für radius');
  await expect(page.getByText('Welchen Radius hat die Weiche?')).toBeVisible();
});
test('zgv_ve=1 adds 3 TPs and shows ack with suffixes', async ({ page }) => {
  await createNI2006(page);
  // answer forward until the zgv_ve question, or drive via Demo-less direct path:
  // answer radius, then proceed to zgv_ve; assert ack when zgv_ve=1 is sent
  await expect(page.getByTestId('ack').last()).toContainText('ZUBA-VE-01');
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** AnswerBar per type, ChatInput, ack-diff, error handling, "Neu" tree flags.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(ui): answer bar, submitAnswer, ack diff, validation errors`.

---

### Task 8: Ready phase, submit dialog, toast, submitted

**Files:**
- Create: `app/instandhalter/src/components/SubmitDialog.tsx`
- Modify: `src/components/SubheaderBar.tsx`, `src/components/ChatPanel.tsx`, `src/state.ts`
- Test: `app/instandhalter/e2e/submit.spec.ts`

**Interfaces:**
- Consumes: `WizardApi.submitSession`, `phaseOf`; `02` §3, §9; `05` `submitDialog*`/`toastSubmitted`.
- Produces: when `phaseOf` → `ready` (nextQuestion null, open 0, tps>0): StatusTag `ready`, `done` bubble (`t('instandhalter.done',{count})`), "Einreichen" enabled. Click → `SubmitDialog` (title `submitDialogTitle`, text `submitDialogText`, `MessageStrip Information` `submitDialogDefaults` when any answer `source==='agent-default'`, note `submitDialogNote`; `[Einreichen Emphasized][Abbrechen]`). Confirm → `submitSession` → Toast `toastSubmitted` → phase `submitted` (tree read-only, Einreichen disabled). Ready guard: disabled unless open==0 AND tps>0.

- [ ] **Step 1: Write failing test** (uses `FEATURE_DEMO_GOLDEN` to reach ready deterministically — see Task 9 for the flag; here assume the Demo button exists or answer through; prefer: set `VITE_FEATURE_DEMO_GOLDEN=1` and use Demo):

```ts
test('golden NI_W2006 reaches ready and submits', async ({ page }) => {
  await page.goto('/?demo=1'); // or env flag
  await createNI2006(page);
  await page.getByRole('button', { name: 'Demo' }).click();
  await expect(page.getByTestId('status-tag')).toHaveText('Bereit zum Einreichen');
  await expect(page.getByTestId('kpi-total')).toHaveText('25');
  await expect(page.getByTestId('kpi-open')).toHaveText('0');
  const einreichen = page.getByRole('button', { name: 'Einreichen' });
  await expect(einreichen).toBeEnabled();
  await einreichen.click();
  await page.getByRole('button', { name: 'Einreichen' }).last().click(); // dialog confirm
  await expect(page.getByText('Eingereicht · 25 TPs')).toBeVisible();
  await expect(page.getByTestId('status-tag')).toHaveText('Eingereicht');
});
```

(If the Demo button is not yet built, Task 8's test answers through the interview; Task 9 adds the Demo flag. To keep Task 8 independently testable, implement a minimal Demo trigger here guarded by the same flag and finish its panel in Task 9. **Ruling point for executor:** if ordering is awkward, build the Demo answer-player in Task 8 and the Meine-Weichen panel in Task 9.)

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** ready detection, done bubble, SubmitDialog, toast, submitted phase.
- [ ] **Step 4: Run → PASS.**
- [ ] **Step 5: Commit** — `feat(ui): ready phase, submit dialog, and submitted state`.

---

### Task 9: "Meine Weichen" panel + Demo golden run

**Files:**
- Create: `app/instandhalter/src/components/MySwitchesPanel.tsx`, `src/dev/demo.ts` (golden answer sequence for NI_W2006, flag-gated)
- Modify: `src/components/SubheaderBar.tsx`, `src/components/ChatPanel.tsx`
- Test: `app/instandhalter/e2e/my-switches.spec.ts`

**Interfaces:**
- Consumes: `WizardApi.listMySessions`; `02` §8, §10; `05` `groupFeedback`/`groupSubmitted`/`feedbackDesc`/`submittedDesc`/`mySwitchesCount`.
- Produces: `MySwitchesPanel` (right side panel, 520px, shadow `--sapContent_Shadow3`): header `Title H4` `mySwitchesCount` + close; `List` with `ListItemGroup` "Rückmeldung vom Approver" (sessions with `reviewComment`, status editing/open-after-reject) and "Eingereicht" (status submitted); rejection detail block (MessageStrip Negative + Schließen/"Angabe korrigieren"). `src/dev/demo.ts` plays the NI_W2006 golden answers through `submitAnswer` when `FEATURE_DEMO_GOLDEN`; the "Demo" button in the chat header is rendered only under that flag.

- [ ] **Step 1: Write failing test:**

```ts
test('Meine Weichen lists own submitted session', async ({ page }) => {
  // create + golden + submit one session first (reuse Task 8 flow)
  await page.getByRole('button', { name: 'Meine Weichen' }).click();
  await expect(page.getByText(/Meine Weichen \(\d+\)/)).toBeVisible();
  await expect(page.getByText('In Prüfung')).toBeVisible();
});
test('Meine Weichen with no sessions shows empty groups, no crash', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Meine Weichen' }).click();
  await expect(page.getByText(/Meine Weichen \(0\)/)).toBeVisible();
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** MySwitchesPanel from `listMySessions`, grouping + rejection detail, and the flag-gated Demo player/button.
- [ ] **Step 4: Run → PASS.** Then run the full acceptance pass: `npm --prefix app/instandhalter run e2e` and confirm every `06-acceptance-criteria.md` → Instandhalter bullet is green.
- [ ] **Step 5: Commit** — `feat(ui): meine-weichen panel and golden demo run`.

---

## Self-Review

**Spec coverage** (`02-app-instandhalter.md` §1–10):
- §1 Layout → Task 5 ✓ · §2 Components → Tasks 5–9 ✓ · §3 Phasen → Tasks 5/6/8 ✓ · §4 Antwort-Leiste → Task 7 ✓ · §5 Platzhalter → Tasks 5/7 ✓ · §6 KPIs → Task 6 ✓ · §7 Baum → Task 6 ✓ · §8 Meine Weichen → Task 9 ✓ · §9 Einreichen → Task 8 ✓ · §10 Golden → Tasks 8/9 ✓
- `01-foundations.md` shared patterns → Task 4 ✓ (Card, KpiTile, ChatBubble, StatusTag, AOTag, ProgressDialog). ProgressDialog is built here but first *used* by the Approver app — acceptable as shared foundation (PROMPT step 2).
- `04-data-contract.md` Instandhalter calls → Task 3 ✓ (all 🔴 gaps already closed in the backend branch; no mock adapters needed).

**Review Focus coverage:** backend 5xx → Task 3 test (BackendError) + Task 7 renders error bubble; EWL → Task 6 test; invalid value → Task 7 test; ready guard with open>0 → Task 2 `phase.test.ts` (`no nextQuestion but open>0 → interview`); empty Meine Weichen → Task 9 test.

**Type consistency:** `Question`/`TP`/`SessionRow`/`Phase`/`TreeNode` defined once in Task 2 `types.ts`, consumed unchanged by Tasks 3–9. `phaseOf` signature fixed in Task 2 and used in Task 8.

**Proportion:** 9 tasks, pure logic TDD'd with unit tests, screens proven by Playwright against the real backend. Component bodies are described by the design doc (referenced, not duplicated) plus exact i18n keys and backend calls — steps give the checkable Playwright assertion, not React source.

**Open ruling for the executor (ledger it):** Task 8 depends on a Demo trigger whose panel lands in Task 9. If answering through the interview by hand is unstable, build the Demo answer-player in Task 8 and only the Meine-Weichen panel in Task 9. Decide at Task 8 and record it.
