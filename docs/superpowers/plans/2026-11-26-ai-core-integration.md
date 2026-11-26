# AI Core Complete Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Vollständige AI-Core-Anbindung: (1) Prüfassistent-Backend mit `OrchestrationClient`, (2) Prüfassistent-Frontend freier Freitext über echtes LLM, (3) Instandhalter-Chat mit A2A-Agenten für natürliche Spracheingabe.

**Architecture:** Das Backend erhält eine neue `ApproveService`-Action `askAssistant` die `OrchestrationClient` aus `@sap-ai-sdk/orchestration` nutzt und den Sitzungskontext (TPs, Angaben, Vollständigkeit) als Systemprompt übergibt. Die Approver-App verdrahtet den Freitextsende-Handler mit dieser Action. Die Instandhalter-App erhält einen A2A-Client, der die Phase-new Freitexteingabe an `/a2a/wizard-agent` routet; die A2A-Antwort wird in die UI-State-Machine gemappt.

**Tech Stack:** `@sap-ai-sdk/orchestration` (bereits installiert), `@cap-js/agents` (bereits aktiv, GPT-5 Deployment `d6be147abe2e07ad`), bestehende React + UI5-WC-Apps.

**Spec:** `design/tp-wizard-design/CLAUDE.md` (Frontend-Regeln), `design/tp-wizard-design/03-app-approver.md` §4/§6 (Prüfassistent-Antworten), `design/tp-wizard-design/02-app-instandhalter.md` §5 (Freitext-Verhalten).

## Global Constraints

- **Keine Credentials im Code.** AI Core Binding kommt ausschließlich aus `default-env.json` via VCAP_SERVICES — niemals hardcoden.
- **GPT-5 / Reasoning:** `max_tokens: 4096`, kein `temperature`-Parameter (GPT-5 unterstützt `temperature=0` nicht mit aktivem Reasoning).
- **Alle UI-Texte aus `05-i18n-de.json`**, Keys 1:1. Keine englischen Texte, keine hardcodierten deutschen Strings.
- **Frontend rechnet keine TPs.** Alles vom Backend.
- **`@sap-ai-sdk/orchestration` `OrchestrationClient` für Backend-LLM-Calls** — kein direkter HTTP-Call zur AI Core API.
- **`strictPort: false` / CORS:** A2A-Calls vom Browser gehen über den Vite-Proxy (`/a2a/` → `:4004`) mit Basic-Auth-Injection.

## Review Focus

- **`askAssistant` ohne Sitzungskontext:** wird aufgerufen bevor `tps`/`answers` geladen sind → System-Prompt muss graceful mit leeren Arrays umgehen. *(Task 1)*
- **A2A-Antwort-Parsing:** GPT-5 kann strukturierte Tool-Calls oder Freitext zurückgeben; der A2A-Client muss beides verarbeiten ohne zu crashen. *(Task 3)*
- **Race condition Prüfassistent:** zweite Frage abschicken bevor erste Antwort eingetroffen → `loading`-State muss requests serialisieren. *(Task 2)*
- **A2A-Session-Kontinuität:** `contextId` aus erster A2A-Antwort muss in Folge-Anfragen mitgeschickt werden (A2A-Protokoll). *(Task 3)*
- **`freetextStub` Schlüssel entfernen:** nach Task 2 ist der Stub-Text tot — Key bleibt in `de.json` aber darf nirgendwo mehr verwendet werden. *(Task 2)*

---

### Task 1: `ApproveService.askAssistant` Backend-Action

**Files:**
- Modify: `srv/approve-service.cds` — neue Action
- Modify: `srv/approve-service.js` — Handler mit `OrchestrationClient`
- Test: `test/approve-service.test.js` — neuer Test (Mocked LLM)

**Interfaces:**
- Produces: `action askAssistant(sessionId: String, question: String) returns { answer: String; source: String }` auf `ApproveService`.
  - Lädt Sitzung, Angaben, TPs.
  - Baut System-Prompt: Rollentext + Weichenkopf + TPs-Zusammenfassung + Angaben-Zusammenfassung.
  - Ruft `OrchestrationClient.chatCompletion({ ... })` auf mit Deployment-Konfiguration aus env (kein hardcodierter Deployment-ID im Code — der `OrchestrationClient` liest das automatisch aus dem VCAP-Binding und dem `model_name: 'gpt-5'`).
  - Gibt `{ answer, source: 'GPT-5 · AI Core' }` zurück.
  - Bei Fehler: `req.error(502, ...)`.

- [ ] **Step 1: Failing test schreiben.** `FL_MOCK_AI=true` → mock `@sap-ai-sdk/orchestration` per `jest.mock`. Test ruft `POST /approve/askAssistant { sessionId, question }` auf und erwartet `{ answer: 'Mock-Antwort', source: 'GPT-5 · AI Core' }`.

```js
jest.mock('@sap-ai-sdk/orchestration', () => ({
  OrchestrationClient: jest.fn().mockImplementation(() => ({
    chatCompletion: jest.fn().mockResolvedValue({ getContent: () => 'Mock-Antwort' }),
  })),
}));

test('askAssistant returns LLM answer', async () => {
  // create + submit a session first
  const { data } = await POST('/approve/askAssistant',
    { sessionId: submittedId, question: 'Warum gibt es ZUBA-WA-02?' },
    AUTH
  );
  expect(data.answer).toBe('Mock-Antwort');
  expect(data.source).toMatch(/GPT-5/);
});
```

- [ ] **Step 2: Run → FAIL** (`FL_MOCK=true node --experimental-vm-modules node_modules/.bin/jest test/approve-service.test.js`).
- [ ] **Step 3: Implementieren.** `approve-service.cds`: Action hinzufügen. `approve-service.js`:

```js
const { OrchestrationClient } = require('@sap-ai-sdk/orchestration');

this.on('askAssistant', async (req) => {
  const { sessionId, question } = req.data;
  const session = await _loadSessionFromDb(sessionId);
  if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);

  const db = await cds.connect.to('db');
  const [answerRows, tpRows] = await Promise.all([
    db.run(SELECT.from('tp.wizard.SessionAnswer').where({ session_sessionId: sessionId })),
    db.run(SELECT.from('tp.wizard.DerivedTP').where({ session_sessionId: sessionId })),
  ]);

  const tpSummary = tpRows.map(tp => `${tp.tpKey} (${tp.isAutomatic ? 'A' : 'O'})`).join(', ');
  const answerSummary = answerRows
    .map(a => `${a.questionId}=${a.answer}`)
    .join('; ');

  const systemPrompt = [
    'Du bist Prüfassistent für eine SAP-Weichenaufnahme (TP-Wizard).',
    `Weiche: ${session.ds100} ${session.switchNumber} (${session.basicForm})`,
    `Abgeleitete TPs (${tpRows.length}): ${tpSummary || '(keine)'}`,
    `Angaben: ${answerSummary || '(keine)'}`,
    'Beantworte fachliche Fragen zu dieser Weiche präzise und auf Deutsch.',
  ].join('\n');

  try {
    const client = new OrchestrationClient({
      llm: { model_name: 'gpt-5', model_params: { max_tokens: 2048 } },
      templating: {
        template: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: '{{question}}' },
        ],
      },
    });
    const response = await client.chatCompletion({ inputParams: { question } });
    return { answer: response.getContent() ?? '', source: 'GPT-5 · AI Core' };
  } catch (err) {
    return req.error(502, `AI-Anfrage fehlgeschlagen: ${err.message}`);
  }
});
```

- [ ] **Step 4: Run → PASS** (alle Tests inkl. neuer).
- [ ] **Step 5: Commit** — `feat(ai): add ApproveService.askAssistant using OrchestrationClient`.

---

### Task 2: Prüfassistent-Frontend — Freitext auf echtes LLM verdrahten

**Files:**
- Modify: `app/shared/src/api/approve-client.ts` — `askAssistant` Method
- Modify: `app/shared/src/api/approve-client.test.ts` — neuer Test
- Modify: `app/approver/src/components/AssistantPanel.tsx` — `handleSend` verdrahten
- Test: `app/approver/e2e/assistant.spec.ts` — 1 neuer E2E-Test

**Interfaces:**
- Consumes: `ApproveApi.askAssistant(sessionId, question): Promise<{answer:string; source:string}>` (neue Methode in Task 1).
- `handleSend` in `AssistantPanel.tsx`: User-Bubble pushen → `loading = true` → `ApproveApi.askAssistant(sessionId, text)` → bot message mit `answer` und `source` → `loading = false`. Auf Fehler: Error-Bubble, kein Crash. Race-Condition-Schutz: zweiter Send während `loading` ist disabled (Button `disabled={loading}`).
- `freetextStub` i18n-Key: bleibt in `de.json` aber wird nirgendwo mehr verwendet. Den Schlüssel `approver.freetextStub` durch einen neuen Thinking-Indicator-Text ersetzen oder einfach nicht mehr referenzieren.

- [ ] **Step 1: Failing Vitest-Test** für `askAssistant` in `approve-client.test.ts`:

```ts
test('askAssistant returns {answer, source} from backend', async () => {
  fetchMock({ answer: 'GPT-Antwort', source: 'GPT-5 · AI Core' });
  const r = await ApproveApi.askAssistant('s', 'Warum gibt es ZUBA-WA-02?');
  expect(r.answer).toBe('GPT-Antwort');
  expect(r.source).toMatch(/GPT-5/);
});
test('askAssistant 502 throws BackendError', async () => {
  fetchMock({ error: { message: 'AI-Anfrage fehlgeschlagen' } }, 502);
  await expect(ApproveApi.askAssistant('s', 'q')).rejects.toMatchObject({ status: 502 });
});
```

- [ ] **Step 2: Run → FAIL** (`npm --prefix app/shared test`).
- [ ] **Step 3: Implementieren.** `approve-client.ts`: `askAssistant(sessionId, question)` → `POST /approve/askAssistant`. `AssistantPanel.tsx`:
  - `const [sending, setSending] = useState(false)` als Loading-State.
  - Send-Button und Input `disabled={sending}`.
  - `handleSend`: `setSending(true)` → push user msg → `try { const r = await ApproveApi.askAssistant(sessionId, text); pushMsg({kind:'bot', text:r.answer, source:r.source}) } catch(e) { pushMsg({kind:'error', text:e.message}) } finally { setSending(false) }`.
  - `sessionId` aus Props (wird von `App.tsx` übergeben, `selected?.sessionId`).

- [ ] **Step 4: Failing E2E-Test** `assistant.spec.ts`:

```ts
test('free-text question gets real LLM answer', async ({ page }) => {
  // wähle eine Session
  await page.locator('ui5-button').filter({ hasText: 'Prüfassistent' }).first().click();
  const input = page.locator('ui5-input[placeholder*="Warum"]');
  await input.evaluate((el: any) => { el.value = 'Was ist ZUBA-?'; });
  await input.evaluate((el: any) => el.dispatchEvent(new Event('input', { bubbles: true })));
  await page.locator('ui5-button').filter({ hasText: 'Senden' }).click();
  // Antwort kommt vom echten Backend (das den Mock-LLM nutzt)
  await expect(page.locator('.bot-message').last()).not.toContainText('Inkrement', { timeout: 15000 });
});
```

- [ ] **Step 5: Run → PASS** (Vitest 34+/34, E2E 36+/36).
- [ ] **Step 6: Commit** — `feat(ai): wire Prüfassistent free-text to askAssistant LLM action`.

---

### Task 3: Instandhalter A2A-Chat — Freitext in Phase `new` über WizardAgentService

**Files:**
- Create: `app/instandhalter/src/api/a2aClient.ts` — typisierter A2A-Client über `/a2a/wizard-agent`
- Modify: `app/instandhalter/src/components/ChatPanel.tsx` — Freitext-Handler in Phase `new` via A2A
- Modify: `app/instandhalter/src/state.ts` — `A2A_STARTED` Action
- Modify: `app/shared/src/i18n/de.json` — evtl. neue Keys für A2A-Ladetext
- Test: `app/instandhalter/e2e/a2a-chat.spec.ts`

**Interfaces:**
- Produces `A2aClient` (Singleton, gleiches Proxy-Setup wie WizardApi): `sendMessage(text, contextId?) → Promise<{answer:string; sessionId?:string; contextId:string}>`.
  - POST `/a2a/wizard-agent` mit A2A-JSON-RPC `method: "message/send"`.
  - Parst die Antwort: wenn `status.state === 'completed'`, extrahiert `message.parts[0].text`.
  - Wenn der Text eine Session-ID enthält (Pattern `Session-ID: <uuid>`), returnt `sessionId`.
  - Speichert `contextId` für Folge-Anfragen.
- `state.ts`: `A2A_STARTED` setzt `phase: 'interview'` nach `START_SESSION` (wenn der Agent eine Session erstellt hat).
- `ChatPanel.tsx`: Im `phase === 'new'`-Zustand, wenn der Nutzer Text in die Eingabe tippt und Enter/Senden drückt:
  1. Wenn der Text nicht leer ist UND nicht `/` (Formular): `A2aClient.sendMessage(text)` → bot Antwort als Bubble anzeigen.
  2. Wenn `sessionId` in der Antwort: dispatch `START_SESSION` (Session aus DB laden, wie beim regulären Flow).

- [ ] **Step 1: Failing E2E-Test** `a2a-chat.spec.ts`:

```ts
test('free-text in phase new triggers A2A and creates session', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('ui5-input[placeholder*="NI"]');
  await input.evaluate((el: any) => { el.value = 'Lege Weiche NI 2006 als EWR an'; });
  await input.evaluate((el: any) => el.dispatchEvent(new Event('input', { bubbles: true })));
  await page.getByRole('button', { name: 'Senden' }).click();
  // agent creates session → bot reply visible, eventually status changes to 'In Erfassung'
  await expect(page.getByText(/angelegt|Session|Weiche/i).first()).toBeVisible({ timeout: 20000 });
});
```

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implementieren.** `a2aClient.ts`:

```ts
let _contextId: string | null = null;

export const A2aClient = {
  async sendMessage(text: string): Promise<{ answer: string; sessionId?: string; contextId: string }> {
    const messageId = crypto.randomUUID();
    const body = {
      jsonrpc: '2.0', id: 1,
      method: 'message/send',
      params: {
        message: { messageId, role: 'user', parts: [{ text }] },
        ...(_contextId ? { contextId: _contextId } : {}),
      },
    };
    const res = await fetch('/a2a/wizard-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`A2A error: ${res.status}`);
    const json = await res.json();
    const task = json.result;
    _contextId = task.contextId;
    const answer = task.status?.message?.parts?.[0]?.text ?? '';
    const sessionMatch = answer.match(/Session-ID:\s*([0-9a-f-]{36})/i);
    return { answer, sessionId: sessionMatch?.[1], contextId: task.contextId };
  },
  reset() { _contextId = null; },
};
```

`ChatPanel.tsx`: Erkennt `inputDisabled`-Phase (phase=new, Eingabefeld aktiv) und leitet Freitext an `A2aClient` weiter. Bei Rückgabe einer `sessionId` wird `WizardApi.getTPPreview`, `getNextQuestion`, `getOpenFields` aufgerufen und `START_SESSION` dispatched — genau wie beim regulären "Weiche anlegen" Flow.

- [ ] **Step 4: Run → PASS** (E2E 37+/37, alle vorherigen Tests grün).
- [ ] **Step 5: Commit** — `feat(ai): wire Instandhalter free-text in phase:new to WizardAgentService A2A`.

---

## Self-Review

**Spec coverage:**
- §4 Prüfassistent `Freitext mit TP-Suffix` → Task 1+2 ✓
- §6 Assistent-Antworten `Regel erklären`, `Freitext` → Task 1 (systemPrompt) + Task 2 ✓
- §2 Instandhalter §5 `phStart: "z. B. „NI, Weiche 2006, EWR""` → Task 3 ✓

**Review-Focus-Abdeckung:**
- `askAssistant` mit leeren Arrays → System-Prompt mit `|| '(keine)'` Fallback (Task 1)
- A2A-Parse: `parts?.[0]?.text ?? ''` + Pattern-Match (Task 3)
- Race condition: `sending`-State disablet zweiten Send (Task 2)
- `contextId`-Kontinuität: im `A2aClient` module-level gespeichert (Task 3)
- `freetextStub` dead Key: nach Task 2 ist er nirgendwo mehr in JSX verwendet (zu prüfen)
