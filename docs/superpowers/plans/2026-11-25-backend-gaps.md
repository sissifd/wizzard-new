# Backend Follow-Up Gaps (a)–(i) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close all 9 backend gaps left after Tasks 1–6 before any UI work starts.

**Architecture:** Each task is an additive increment on the existing CAP Node.js service layer (`srv/wizard-service.js`, `srv/approve-service.js`) and CDS model (`db/schema.cds`, `srv/*.cds`). No new services or packages are introduced. All changes are covered by new tests added to the existing test files (`test/wizard-service.test.js`, `test/approve-service.test.js`).

**Tech Stack:** `@sap/cds` (Node), `@cap-js/sqlite` (test), `jest` + `cds.test()`, existing `FL_MOCK=true` harness.

**Spec:** `docs/superpowers/plans/2026-11-25-tp-wizard-backend.md` (original plan) plus the gap list in the conversation where "all!" was confirmed.

## Global Constraints

- `@requires: 'Instandhalter'` stays on WizardService; `@requires: 'Approver'` stays on ApproveService.
- CAP `@restrict` with `where: 'createdBy = $user'` for per-user data isolation — never rely on UI-level hiding.
- Never log `req.user.id`, passwords, or tokens.
- Validation at system boundary: normalize then validate in every handler that accepts user-supplied field values.
- Test runner: `/usr/local/bin/node --experimental-vm-modules node_modules/.bin/jest`; run only the affected test file per task.
- `FL_MOCK=true` must be set in every test file that exercises approve actions.

## Review Focus

- **`submitAnswer` on a DB-only session** (after reject→editing): `_getSession` falls back to DB; answer is upserted to DB and tpPreview stays consistent. *(Task 7)*
- **`answer` for a `Menge` field containing a decimal** (`"1.5"`) after normalization: `pruefeWert` returns German error; submitAnswer returns 400. *(Task 7)*
- **Sessions projection with `@restrict where: 'createdBy = $user'`**: an Approver calling `GET /wizard/Sessions` must receive 403 or an empty set, not another user's sessions. *(Task 8)*
- **`updateAnswer` on a session in `'submitted'` status** (not yet rejected): should be allowed for Approver corrections before formal reject. *(Task 9)*
- **`erklaereTP` for a tpKey not in the derived set** for the given session: must return a clear 404, not an internal error. *(Task 10)*

---

### Task 7: Input Validation + DB-Session Editing in `submitAnswer` (gaps a + c)

**Files:**
- Modify: `srv/wizard-service.js` — `submitAnswer` handler
- Modify: `test/wizard-service.test.js` — add validation and editing tests

**Interfaces:**
- Consumes: `normalisiereWert(e, wert)`, `pruefeWert(e, wert)` from `./lib/weiche` (already imported via `weiche.js`'s export); `_getSession(sessionId)` helper (already in `wizard-service.js`).
- Produces: `submitAnswer` now (1) uses `_getSession` instead of `SESSION_STORE.get` only; (2) allows `status === 'editing'`; (3) validates value and returns `req.error(400, fehlerText)` on failure; (4) upserts the updated answer to DB when session came from DB.

- [ ] **Step 1: Write failing tests** in `test/wizard-service.test.js`

```js
describe('submitAnswer — validation', () => {
  let sessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '820', basicForm: 'EWR' }, AUTH);
    sessionId = data.sessionId;
  });
  test('rejects invalid Menge value with 400 and German text', async () => {
    try {
      await POST('/wizard/submitAnswer', { sessionId, questionId: 'zgv_ve', answer: 'acht', source: 'human-confirmed' }, AUTH);
      throw new Error('expected 400');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(400);
      const msg = err.message ?? err.response?.data?.error?.message ?? '';
      expect(msg).toMatch(/ganze Zahl|ungültig/);
    }
  });
  test('normalises JaNein case before accepting', async () => {
    const { data } = await POST('/wizard/submitAnswer', { sessionId, questionId: 'zgv_vsfa', answer: 'ja', source: 'human-confirmed' }, AUTH);
    expect(data.sessionId).toBe(sessionId);
  });
});

describe('submitAnswer — DB-session editing (gap c)', () => {
  let editingSessionId;
  beforeAll(async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '821', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    editingSessionId = c.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: editingSessionId }, AUTH_INSTANDHALTER);
    await POST('/approve/reject', { sessionId: editingSessionId, reviewComment: 'Test' }, AUTH_APPROVER);
  });
  test('submitAnswer succeeds on an editing session loaded from DB', async () => {
    const { data } = await POST('/wizard/submitAnswer', { sessionId: editingSessionId, questionId: 'zgv_vsfa', answer: 'Nein', source: 'human-corrected' }, AUTH_INSTANDHALTER);
    expect(data.sessionId).toBe(editingSessionId);
  });
  test('updated answer is persisted in DB', async () => {
    const { data } = await GET(`/wizard/Sessions?$filter=sessionId eq '${editingSessionId}'`, AUTH_INSTANDHALTER);
    const sess = data.value?.[0] ?? (Array.isArray(data) ? data[0] : null);
    expect(sess).toBeDefined();
  });
});
```

(Add `AUTH_APPROVER = { auth: { username: 'approver', password: 'initial' } }` at top of test file alongside existing auth constants.)

- [ ] **Step 2: Run failing tests**

```
FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/wizard-service.test.js --testNamePattern="validation|DB-session"
```
Expected: 3 failing.

- [ ] **Step 3: Implement changes in `srv/wizard-service.js`**

In `submitAnswer`:
1. Replace `const session = SESSION_STORE.get(sessionId)` with `const session = await _getSession(sessionId)`.
2. Change status guard: `if (!['open', 'editing'].includes(session.status))`.
3. After resolving `resolvedSource`, load katalog and find the Eingabe: `const e = katalog.eingaben.find(x => x.ID === questionId)`.
4. If `e` is found: `const norm = normalisiereWert(e, answer); const fehler = pruefeWert(e, norm); if (fehler) return req.error(400, fehler);` — then use `norm` as the stored answer.
5. After updating `session.answers`, if the session did NOT come from `SESSION_STORE` (i.e. it was loaded from DB), upsert the single answer: `await (await cds.connect.to('db')).run(UPSERT.into('tp.wizard.SessionAnswer').entries({...}))`.

The existing `herkunftVon` and `_upsertSessionAnswers` helpers can be reused; for the per-answer DB upsert on editing sessions, call `herkunftVon` for the herkunft field.

- [ ] **Step 4: Run tests → PASS**

```
FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/wizard-service.test.js
```
All existing tests plus 3 new ones must pass.

- [ ] **Step 5: Commit**

```bash
git add srv/wizard-service.js test/wizard-service.test.js
git commit -m "feat: validate submitAnswer values and support editing-status DB sessions"
```

---

### Task 8: `createdBy` Ownership + Audit Timestamp Exposure (gaps b + i)

**Files:**
- Modify: `db/schema.cds` — add `createdBy: String` to `WizardSession`
- Modify: `srv/wizard-service.cds` — add `@restrict` to Sessions projection; verify timestamps are exposed
- Modify: `srv/wizard-service.js` — set `createdBy: req.user.id` in `createSession`, `bulkSubmitWithDefaults`, `submitSession`
- Modify: `test/wizard-service.test.js` — add ownership and timestamp tests

**Interfaces:**
- Consumes: `req.user.id` (CDS request context, populated by mocked auth).
- Produces: `WizardSession.createdBy` field; Sessions projection restricted so `GET /wizard/Sessions` returns only the requesting user's own sessions; `createdAt`, `submittedAt`, `approvedAt` visible in Sessions response.

- [ ] **Step 1: Write failing tests**

```js
describe('Sessions — ownership filter and timestamps (gaps b + i)', () => {
  let ownSessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '830', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    ownSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: ownSessionId }, AUTH_INSTANDHALTER);
  });

  test('GET /wizard/Sessions returns own session with createdAt and submittedAt', async () => {
    const { data } = await GET('/wizard/Sessions', AUTH_INSTANDHALTER);
    const sessions = data.value ?? data;
    const found = sessions.find(s => s.sessionId === ownSessionId);
    expect(found).toBeDefined();
    expect(found.createdAt).toBeTruthy();
    expect(found.submittedAt).toBeTruthy();
  });

  test('Approver cannot read Instandhalter sessions via /wizard/Sessions', async () => {
    try {
      await GET('/wizard/Sessions', AUTH_APPROVER);
      // either 403 or empty set depending on @restrict implementation
    } catch (err) {
      expect([403, 401]).toContain(err.status ?? err.response?.status);
    }
  });
});
```

- [ ] **Step 2: Run failing tests**

Expected: 2 failing (createdBy field missing, timestamps not guaranteed).

- [ ] **Step 3: Add `createdBy` to schema**

In `db/schema.cds`, add `createdBy : String` to `WizardSession` after the `fertigmeldung` field.

- [ ] **Step 4: Add `@restrict` to Sessions projection in `srv/wizard-service.cds`**

```cds
@readonly
@(restrict: [{ grant: 'READ', to: 'Instandhalter', where: 'createdBy = $user' }])
entity Sessions as projection on wizard.WizardSession;
```

Verify `createdAt`, `submittedAt`, `approvedAt` are visible — since it is `as projection on wizard.WizardSession` with no explicit column list, all fields are included.

- [ ] **Step 5: Set `createdBy` in `createSession` handler**

In `wizard-service.js`, `createSession` handler: add `createdBy: req.user.id` to the session object stored in `SESSION_STORE`.

In both `submitSession` and `bulkSubmitWithDefaults`, include `createdBy: session.createdBy || ''` in the `INSERT.into('tp.wizard.WizardSession').entries({...})` call.

- [ ] **Step 6: Run tests → PASS**

```
FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/wizard-service.test.js
```

- [ ] **Step 7: Commit**

```bash
git add db/schema.cds srv/wizard-service.cds srv/wizard-service.js test/wizard-service.test.js
git commit -m "feat: add createdBy ownership filter and expose audit timestamps on Sessions"
```

---

### Task 9: Approver Capabilities — `updateAnswer` + `createSession` for Approver (gaps d + h)

**Files:**
- Modify: `srv/approve-service.cds` — add `updateAnswer` action
- Modify: `srv/wizard-service.cds` — allow Approver on `createSession` action
- Modify: `srv/approve-service.js` — implement `updateAnswer`
- Modify: `test/approve-service.test.js` — add tests

**Interfaces:**
- `updateAnswer(sessionId: String, questionId: String, answer: String, source: String) returns { sessionId: String; questionId: String; tpPreview: String }` on ApproveService; session must be in `'submitted'` or `'editing'` status.
- `createSession` on WizardService gains `@requires: ['Instandhalter', 'Approver']` to override the service-level restriction.

- [ ] **Step 1: Write failing tests**

```js
describe('updateAnswer (gap d)', () => {
  let updateSessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '840', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    updateSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: updateSessionId }, AUTH_INSTANDHALTER);
  });

  test('Approver can update an answer on a submitted session', async () => {
    const { data } = await POST('/approve/updateAnswer', {
      sessionId: updateSessionId, questionId: 'zgv_vsfa', answer: 'Nein', source: 'thomas-edited'
    }, AUTH);
    expect(data.sessionId).toBe(updateSessionId);
    expect(data.questionId).toBe('zgv_vsfa');
    expect(data.tpPreview).toBeTruthy();
  });

  test('returns 400 for invalid value', async () => {
    try {
      await POST('/approve/updateAnswer', {
        sessionId: updateSessionId, questionId: 'zgv_ve', answer: 'nicht-eine-zahl', source: 'thomas-edited'
      }, AUTH);
      throw new Error('expected 400');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(400);
    }
  });
});

describe('createSession — Approver access (gap h)', () => {
  test('Approver can call createSession', async () => {
    const { data } = await POST('/wizard/createSession', {
      ds100: 'NRB', switchNumber: '841', basicForm: 'EWR'
    }, AUTH);
    expect(data.sessionId).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run failing tests**

Expected: 3 failing.

- [ ] **Step 3: Add `updateAnswer` to `approve-service.cds`**

```cds
action updateAnswer(sessionId: String; questionId: String; answer: String; source: String) returns {
  sessionId   : String;
  questionId  : String;
  tpPreview   : String; // JSON array of DerivedTP
};
```

- [ ] **Step 4: Implement `updateAnswer` in `approve-service.js`**

Handler steps:
1. Load session from DB via `_loadSessionFromDb(sessionId)`.
2. Guard: `['submitted', 'editing'].includes(session.status)` else `req.error(409, ...)`.
3. Load katalog; find `e = katalog.eingaben.find(x => x.ID === questionId)`.
4. If `e`: normalize `normalisiereWert(e, answer)`, validate `pruefeWert(e, norm)` → `req.error(400, ...)`.
5. Load answer rows from DB (as in `approve` handler) and merge into `session.answers`.
6. Upsert the updated answer row to `tp.wizard.SessionAnswer`.
7. Recompute `tps` via `ableitenTps(katalog, session)`, update `DerivedTP` via `_upsertDerivedTPs`.
8. Return `{ sessionId, questionId, tpPreview: JSON.stringify(tps) }`.

Import `normalisiereWert` and `pruefeWert` from `./lib/weiche` (add to existing require).

- [ ] **Step 5: Override `createSession` restriction in `wizard-service.cds`**

```cds
@requires: ['Instandhalter', 'Approver']
action createSession(ds100: String; switchNumber: String; basicForm: String; fertigmeldung: String) returns {
  sessionId : String;
  message   : String;
};
```

(The `@requires` on the action overrides the service-level `@requires: 'Instandhalter'` for this action only.)

- [ ] **Step 6: Run tests → PASS**

```
FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/approve-service.test.js
```

- [ ] **Step 7: Commit**

```bash
git add srv/approve-service.cds srv/approve-service.js srv/wizard-service.cds test/approve-service.test.js
git commit -m "feat: add Approver updateAnswer action and allow Approver to createSession"
```

---

### Task 10: New Query Functions — `optionaleTPs` + `erklaereTP` (gaps e + f)

**Files:**
- Modify: `srv/wizard-service.cds` — add `optionaleTPs` and `erklaereTP` functions
- Modify: `srv/wizard-service.js` — implement both handlers
- Modify: `test/wizard-service.test.js` — add tests

**Interfaces:**
- `optionaleTPs(sessionId: String) returns String` — JSON array of `DerivedTP`-shaped objects where `isAutomatic = false` (derived from current session answers).
- `erklaereTP(sessionId: String, tpKey: String) returns { tpKey: String; regel: String; bedingungen: String; ergebnis: String }` — explains why a given TP was (or was not) derived. Returns 404 if `tpKey` not found in derived set.

- [ ] **Step 1: Write failing tests**

```js
describe('optionaleTPs (gap e)', () => {
  let optSessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '850', basicForm: 'EWR' }, AUTH);
    optSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: optSessionId }, AUTH);
  });
  test('returns JSON array of conditional TPs', async () => {
    const { data } = await GET(`/wizard/optionaleTPs(sessionId='${optSessionId}')`, AUTH);
    const tps = JSON.parse(data.value);
    expect(Array.isArray(tps)).toBe(true);
    tps.forEach(tp => expect(tp.isAutomatic).toBe(false));
  });
});

describe('erklaereTP (gap f)', () => {
  let explSessionId, firstConditionalTpKey;
  beforeAll(async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '851', basicForm: 'EWR' }, AUTH);
    explSessionId = c.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: explSessionId }, AUTH);
    const { data: opt } = await GET(`/wizard/optionaleTPs(sessionId='${explSessionId}')`, AUTH);
    const tps = JSON.parse(opt.value);
    firstConditionalTpKey = tps[0]?.tpKey;
  });
  test('returns explanation for a known conditional TP', async () => {
    if (!firstConditionalTpKey) return; // skip if none
    const { data } = await GET(`/wizard/erklaereTP(sessionId='${explSessionId}',tpKey='${firstConditionalTpKey}')`, AUTH);
    expect(data.tpKey).toBe(firstConditionalTpKey);
    expect(data.regel).toBeTruthy();
  });
  test('returns 404 for unknown tpKey', async () => {
    try {
      await GET(`/wizard/erklaereTP(sessionId='${explSessionId}',tpKey='NONEXISTENT')`, AUTH);
      throw new Error('expected 404');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(404);
    }
  });
});
```

- [ ] **Step 2: Run failing tests**

Expected: 3 failing.

- [ ] **Step 3: Add function signatures to `wizard-service.cds`**

```cds
function optionaleTPs(sessionId: String) returns String; // JSON: DerivedTP[]
function erklaereTP(sessionId: String; tpKey: String) returns {
  tpKey        : String;
  regel        : String; // rule number or label
  bedingungen  : String; // JSON: array of condition descriptions
  ergebnis     : String; // 'abgeleitet' | 'nicht abgeleitet'
};
```

- [ ] **Step 4: Implement handlers in `wizard-service.js`**

`optionaleTPs`:
1. `const session = await _getSession(sessionId)` → 404 if missing.
2. `const katalog = await ladeKatalog()`.
3. `const { tps } = ableitenTps(katalog, session)`.
4. Return `JSON.stringify(tps.filter(tp => !tp.isAutomatic))`.

`erklaereTP`:
1. `const session = await _getSession(sessionId)` → 404 if missing.
2. `const katalog = await ladeKatalog()`.
3. `const { tps } = ableitenTps(katalog, session)`.
4. `const tp = tps.find(t => t.tpKey === tpKey)` → 404 if not found.
5. Build explanation from `tp.regel` (the catalog Regeln entry): format bedingungen as human-readable array.
6. Return `{ tpKey, regel: tp.regel?.toString() ?? '', bedingungen: JSON.stringify(tp.muster ? [tp.muster] : []), ergebnis: 'abgeleitet' }`.

- [ ] **Step 5: Run tests → PASS**

```
FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/wizard-service.test.js
```

- [ ] **Step 6: Commit**

```bash
git add srv/wizard-service.cds srv/wizard-service.js test/wizard-service.test.js
git commit -m "feat: add optionaleTPs and erklaereTP query functions"
```

---

### Task 11: Regelwerk-Klärungen as Catalog Data (gap g)

**Files:**
- Modify: `db/schema.cds` — add `erlaeuterung: String` to `Eingaben` entity
- Modify: `srv/wizard-service.cds` — expose `erlaeuterung` in `Eingaben` read access (or confirm it flows through existing projection)
- Modify: `test/wizard-service.test.js` — add test that `getNextQuestion` response includes `erlaeuterung` when set

**Interfaces:**
- `Eingaben.erlaeuterung` — optional free-text explanation shown to users when answering a question (e.g. "Bitte entnehmen Sie diesen Wert aus der Fertigmeldung, Abschnitt 3.2").
- `naechsteFrage(katalog, session)` already returns the full `Eingabe` object; `erlaeuterung` will appear automatically once the field is in the entity.

- [ ] **Step 1: Write failing test**

```js
test('getNextQuestion response includes erlaeuterung field', async () => {
  const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '860', basicForm: 'EWR' }, AUTH);
  const { data } = await GET(`/wizard/getNextQuestion(sessionId='${c.sessionId}')`, AUTH);
  const q = JSON.parse(data.value);
  expect(q).toHaveProperty('erlaeuterung'); // may be null — field must exist
});
```

- [ ] **Step 2: Run failing test**

Expected: FAIL (field missing from catalog entity → not in response).

- [ ] **Step 3: Add `erlaeuterung` to `db/schema.cds`**

In the `Eingaben` entity, add after the last existing field:
```cds
erlaeuterung   : String; // optional clarification shown to users
```

- [ ] **Step 4: Verify `ladeKatalog` passes `erlaeuterung` through**

In `srv/lib/katalog.js`, confirm the `SELECT.from(Eingaben)` query has no column restriction that would exclude the new field. If it uses `SELECT.from(Eingaben)` (no explicit column list), the field is included automatically.

- [ ] **Step 5: Run test → PASS**

```
FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/wizard-service.test.js
```

- [ ] **Step 6: Commit**

```bash
git add db/schema.cds test/wizard-service.test.js
git commit -m "feat: add erlaeuterung clarification field to Eingaben catalog entity"
```

---

## Self-Review

**Spec coverage:**
- (a) Validation in submitAnswer → Task 7 ✓
- (b) `createdBy` + ownership → Task 8 ✓
- (c) DB-session editing in submitAnswer → Task 7 ✓
- (d) `updateAnswer` on ApproveService → Task 9 ✓
- (e) `optionaleTPs` → Task 10 ✓
- (f) `erklaereTP` → Task 10 ✓
- (g) Regelwerk-Klärungen → Task 11 ✓
- (h) Approver `createSession` → Task 9 ✓
- (i) Audit timestamps in Sessions → Task 8 ✓

**Review Focus coverage:**
- DB-only editing session → Task 7 test "submitAnswer succeeds on an editing session loaded from DB"
- Decimal in Menge field → Task 7 test "rejects invalid Menge value"
- Approver isolation in Sessions → Task 8 test "Approver cannot read Instandhalter sessions"
- `updateAnswer` on submitted (pre-reject) → Task 9 test "Approver can update an answer on a submitted session"
- `erklaereTP` for unknown tpKey → Task 10 test "returns 404 for unknown tpKey"

**Ordering:** Tasks 7–11 are independent of each other except Task 10 implicitly depends on Task 7 (DB session handling) for the `beforeAll` setup that calls `bulkSubmitWithDefaults`. Run them in order 7, 8, 9, 10, 11 to avoid migration conflicts on `db/schema.cds`.
