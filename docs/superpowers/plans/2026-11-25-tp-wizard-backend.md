# TP-Wizard Weiche — Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein CAP-Node-Backend, das aus dem geprüften EWR-Regelwerk die TP-Struktur einer Weiche deterministisch ableitet und per OData + A2A-Agent (chat-first) für zwei Rollen bereitstellt, mit gemocktem S/4HANA-Write-Back.

**Architecture:** Read-only Regelwerk-Katalog (aus CSV geseedet) + reine Ableitungs-Engine + CAP-Glue. Drei Services über demselben Modell: WizardService (OData-Aktionen), WizardAgentService (`@agent`/A2A, LLM führt nur den Dialog, Engine rechnet), ApproveService (Prüfen/Freigeben → Write-Back-Port). Engine, Datenmodell, Katalog-Loader und Write-Back-Port werden aus der bewährten Vor-Arbeit `tp-wizard-cap` portiert und gegen zwei Golden-Weichen abgesichert.

**Tech Stack:** `@sap/cds` (Node), `@cap-js/sqlite` (Dev), `@cap-js/hana` (Prod), `@cap-js/agents` (A2A, Node-LLM), `jest` + `cds.test()`.

**Spec:** `docs/superpowers/specs/2026-11-25-tp-wizard-weiche-design.md`

## Global Constraints

- **Determinismus:** `srv/lib/engine.js` nutzt keine DB-/Netz-/Zeit-/Zufallszugriffe (Invariante der Golden-Tests).
- **Golden-Reproduktion:** `NI_W2006` → genau **25** TPs, `NRB_W806` → genau **110** TPs (Abgleich gegen `Regelwerk/ergebnis-*.csv`, Spalte `TP`).
- **Nur Grundbauform `EWR`** — für andere Formen werden keine TPs abgeleitet, stattdessen ein Hinweis.
- **Sicherheit (Muster `cap-mcp-agent-example`):** `@requires` je Service; Schreiben nur über explizite Aktionen; Lese-/Query-Tool SELECT-only; CDS-Projektion als Datengrenze; Nachrichten-Quota `cds.agents.quotas.maxIncomingMessageLength`. Verbatim-Zitatprüfung für Dokumentwerte.
- **Rollen:** `Instandhalter`, `Approver`. Dev: gemockte Auth (`kind: mocked`), je ein Nutzer pro Rolle.
- **Write-Back-Toggle:** `FL_MOCK=true` → Mock; sonst echter S/4HANA-Aufruf über Destination `S4H_FL`.
- **Versionen vor `npm install` mit `npm view <pkg> version` prüfen.** Ausgangs-Pins (Beispiel-Framework): `@sap/cds` 10.2.2, `@cap-js/agents` 0.9.11 — nicht blind übernehmen.
- **CLAUDE.md:** nur aus `@sap/cds`-Fassade importieren (keine internen Pfade); getippte Entitäten statt String-Referenzen; keine sensiblen Daten loggen; `node_modules/.bin`-Tools.
- **Namespace:** `tp.wizard`. Engine arbeitet case-sensitiv mit den Angabe-IDs aus dem Katalog.

## Review Focus

- **Offene/unbeantwortete Angabe mitten in der Ableitung** → Engine liefert Teil-TPs + `hinweise` (Dreiwert `null`), kein Absturz. *(Task 2)*
- **Ungültiger Antworttyp** (z. B. Text für `Menge`) → `pruefeWert` lehnt mit deutscher Meldung ab. *(Task 3)*
- **Nicht-EWR-Grundbauform** → keine TPs, stattdessen Hinweis „kein Regelwerk". *(Task 3)*
- **Verbatim-Zitat fehlt** → Dokumentwert ohne wörtliche Textstelle in der Fertigmeldung wird abgelehnt. *(Task 3)*
- **`approve` auf Session außerhalb `submitted|editing`** → Fehler 409, kein Write-Back. *(Task 6)*

---

### Task 1: Projektgerüst, Datenmodell & Regelwerk-Seeding

**Files:**
- Create: `package.json`, `.cdsrc.json` (oder `cds`-Block in `package.json`), `.gitignore`, `.nvmrc`
- Create: `db/schema.cds` (Port aus `…/tp-wizard-cap/db/schema.cds`, Namespace `tp.wizard`)
- Create: `db/data/tp.wizard-Eingaben.csv`, `-Regeln.csv`, `-Bedingungen.csv`, `-ForlaPlaetze.csv` (aus `Regelwerk/csv/`)
- Test: `test/seed.test.js`

**Interfaces:**
- Produces: Entitäten `tp.wizard.Eingaben`, `Regeln`, `Bedingungen`, `ForlaPlaetze`, `WizardSession`, `SessionAnswer`, `DerivedTP` mit den Feldern aus `…/tp-wizard-cap/db/schema.cds` (Enums `Eingabetyp`, `Operator`, `Herkunft`). `DerivedTP.isAutomatic` ist ein Anzeige-Flag (strukturell abgeleitet, s. Task 2), **kein** geseedetes Feld.

- [ ] **Step 1: Seed-CSVs aufbereiten.** `Regelwerk/csv/*.csv` nach `db/data/` kopieren und auf das CAP-Schema mappen: Dateinamen `tp.wizard-<Entität>.csv`; in `Bedingungen` die Spalten auf `regel_nr;pos;angabe_ID;operator;wert` umbenennen (Quelle hat `regel_nr;pos;angabe;operator;wert`); `Eingaben` um `pos` ergänzen, falls nicht vorhanden (Reihenfolge = Katalogreihenfolge).
- [ ] **Step 2: Failing test schreiben** (`test/seed.test.js`, `cds.test()` gegen SQLite):

```js
const cds = require('@sap/cds');
const { expect } = cds.test(__dirname + '/..');
test('Katalog ist vollständig geseedet', async () => {
  const { Eingaben, Regeln, ForlaPlaetze, Bedingungen } = cds.entities('tp.wizard');
  expect(await SELECT.from(Eingaben)).to.have.length(41);
  expect(await SELECT.from(Regeln)).to.have.length(99);
  expect(await SELECT.from(ForlaPlaetze)).to.have.length(348);
  const b = await SELECT.one.from(Bedingungen).where({ regel_nr: 26, pos: 1 });
  expect(b).to.include({ angabe_ID: 'zgv_vsfa', operator: 'EQ', wert: 'Ja' });
});
```

- [ ] **Step 3: Test ausführen → FAIL** (`node_modules/.bin/jest test/seed.test.js`), erwartet Fehler „no such table"/Modell fehlt.
- [ ] **Step 4: Gerüst + Modell anlegen.** `package.json` (Deps + `cds`-Block: `requires.auth kind: mocked` mit je einem Nutzer für `Instandhalter` und `Approver`; `requires.db` SQLite dev / HANA prod; `agents.quotas.maxIncomingMessageLength`), `db/schema.cds` portieren (Namespace `tp.wizard`, unverändert gegenüber Vorlage). Versionen vorab mit `npm view` prüfen, dann `npm install`.
- [ ] **Step 5: Test ausführen → PASS.**
- [ ] **Step 6: Commit.** `git init`, Branch `feat/tp-wizard-backend`, dann:

```bash
git add -A && git commit -m "feat: scaffold CAP project with seeded Regelwerk catalog"
```

---

### Task 2: Reine Ableitungs-Engine + Golden-Tests

**Files:**
- Create: `srv/lib/engine.js` (Port aus `…/tp-wizard-cap/srv/lib/engine.js`)
- Create: `test/golden/GoldenEingaben.csv`, `test/golden/ergebnis-NI_W2006.csv`, `test/golden/ergebnis-NRB_W806.csv` (Kopien aus `Regelwerk/`)
- Test: `test/rule-engine.test.js`

**Interfaces:**
- Consumes: `katalog = { eingaben:[], regeln:[], forla:Map }` (Form wie `katalog.js`, Task 3 lädt es; der Test baut es direkt aus den CSVs).
- Produces: `ableiten(katalog, kopf, angaben) → { plaetze, angaben, offeneAngaben, hinweise }`; `kopf = { betriebsstelle, weichennummer, grundbauform }`. `plaetze[i]` enthält `schluessel, suffix, elternSuffix, bezeichnung, positionsnummer, planergruppe, klassen, bereich, regel, muster, ebene, automatisch`. `automatisch = (regel.bedingungen.length === 0)`. Export zusätzlich: `erfuellt`, `istSichtbar`, `vervollstaendige`, `offeneAngaben`, `parseBedingungen`, `forlaMuster`, `schluessel`.

- [ ] **Step 1: Failing test schreiben.** Golden-CSVs laden, Katalog aus `Regelwerk/csv` aufbauen, `GoldenEingaben.csv` je Fall in eine `angaben`-Map + `kopf` (`_betriebsstelle`/`_weichennummer`) wandeln, `ableiten` aufrufen, Schlüsselmenge mit Spalte `TP` der `ergebnis-*.csv` vergleichen:

```js
test.each([['NI_W2006', 25], ['NRB_W806', 110]])('Golden %s → %i TPs', (fall, anzahl) => {
  const { kopf, angaben } = goldenEingaben(fall);
  const { plaetze } = ableiten(katalog, kopf, angaben);
  const ist = new Set(plaetze.map(p => p.schluessel));
  const soll = new Set(ergebnis(fall).map(r => r.TP));
  expect(ist).to.deep.equal(soll);
  expect(plaetze).to.have.length(anzahl);
});
test('offene Pflicht-Menge → Teil-TPs + Hinweis, kein Absturz', () => {
  const { plaetze, hinweise } = ableiten(katalog, { betriebsstelle:'NI', weichennummer:'1', grundbauform:'EWR' }, { grundbauform:'EWR' });
  expect(hinweise.join(' ')).to.match(/offen|wartet/i);
  expect(plaetze.length).to.be.greaterThan(0);
});
```

- [ ] **Step 2: Test ausführen → FAIL** („ableiten is not defined").
- [ ] **Step 3: `engine.js` portieren** (1:1 aus der Vorlage; rein, keine DB/Netz/Zeit/Zufall).
- [ ] **Step 4: Test ausführen → PASS** (beide Golden-Fälle exakt, Teil-Ableitung mit Hinweis).
- [ ] **Step 5: Commit** — `feat: port deterministic rule engine with golden tests`.

---

### Task 3: Katalog-Loader & CAP-Glue (`weiche.js`)

**Files:**
- Create: `srv/lib/katalog.js` (Port), `srv/lib/weiche.js` (Port)
- Test: `test/weiche.test.js`

**Interfaces:**
- Consumes: `engine.js` (Task 2); DB-Entitäten (Task 1) via `cds.entities('tp.wizard')`.
- Produces: `ladeKatalog() → {eingaben, regeln, forla}` (memoisiert), `resetKatalog()`. Aus `weiche.js`: `ableitenTps(katalog, session) → { tps, offeneAngaben, hinweise, angaben }` (tps in `DerivedTP`-Form: `tpKey, posNr, tpLabel, area, level, parentTpKey, isAutomatic, planergruppe, klassen, regel, muster`); `naechsteFrage(katalog, session)`; `vorgaben(katalog, grundbauform)`; `normalisiereWert(e, wert)`; `pruefeWert(e, wert) → string|null`; `uebernehmeDokumentwerte(katalog, session, werte) → { uebernommen, abgelehnt }`; `validiere(tps)`.

- [ ] **Step 1: Failing test schreiben** (Katalog aus DB über `cds.test()`), Fälle entlang Review Focus:

```js
test('naechsteFrage liefert erste offene Pflicht-Angabe', async () => { /* leere Session → erwartet erste sichtbare, nicht abgeleitete fuerTpNoetig-Angabe */ });
test('pruefeWert lehnt Text für Menge ab', () => { expect(pruefeWert({typ:'Menge',ID:'zgv_ve'}, 'acht')).to.match(/ganze Zahl/); });
test('Nicht-EWR → keine TPs, Hinweis', async () => { /* session.basicForm='EWL' → tps leer, hinweise enthält "kein Regelwerk" */ });
test('Dokumentwert ohne wörtliche Textstelle wird abgelehnt', async () => { /* fertigmeldung ohne Zitat → abgelehnt[].grund matcht /Textstelle/ */ });
```

- [ ] **Step 2: Test ausführen → FAIL.**
- [ ] **Step 3: `katalog.js` + `weiche.js` portieren** (Nicht-EWR-Guard und Verbatim-Prüfung wie in der Vorlage beibehalten).
- [ ] **Step 4: Test ausführen → PASS.**
- [ ] **Step 5: Commit** — `feat: port catalog loader and CAP glue (next-question, defaults, verbatim check)`.

---

### Task 4: WizardService (OData) — Anlage-Flow

**Files:**
- Create: `srv/wizard-service.cds`, `srv/wizard-service.js`
- Test: `test/wizard-service.test.js`

**Interfaces:**
- Consumes: `weiche.js`, `katalog.js`.
- Produces: `@path:'/wizard'`, `@requires:'Instandhalter'`. Aktionen (Signaturen wie Vorlage): `createSession(ds100, switchNumber, basicForm) → {sessionId}`; `submitAnswer(sessionId, questionId, answer, source) → {sessionId, nextQuestion, tpPreview}` (JSON-Strings); `getNextQuestion(sessionId)`; `getTPPreview(sessionId)`; `getOpenFields(sessionId)`; `getSmartDefaults(basicForm)`; `bulkSubmitWithDefaults(sessionId)`; `submitSession(sessionId)`. Read-only Projektion `Sessions`/`DerivedTP` für die Vorschau-Anzeige.

- [ ] **Step 1: Failing test schreiben** (`cds.test`, HTTP via `POST`): `createSession(NRB/806/EWR)` → `submitAnswer` für die Golden-Angaben nacheinander → `tpPreview` wächst → nach allen Angaben `submitSession` → Session in DB mit `status:'submitted'` und `derivedTPCount: 110`; `DerivedTP`-Zeilen persistiert.
- [ ] **Step 2: Test ausführen → FAIL.**
- [ ] **Step 3: `wizard-service.cds` + `.js` portieren** (nur Anlage-/Submit-Teil; Persistenz `WizardSession`/`SessionAnswer`/`DerivedTP` wie Vorlage; `@requires:'Instandhalter'`).
- [ ] **Step 4: Test ausführen → PASS.**
- [ ] **Step 5: Commit** — `feat: add WizardService OData actions for guided creation`.

---

### Task 5: WizardAgentService (`@agent`, A2A, chat-first)

**Files:**
- Create: `srv/wizard-agent-service.cds`, `srv/wizard-agent-service.js`
- Test: `test/wizard-agent.test.js`

**Interfaces:**
- Consumes: dieselbe Engine/Glue + `WizardService`-Logik.
- Produces: `@agent`, `@requires:'Instandhalter'`, `@agent.instructions` (System-Prompt: „Du führst eine Weichenaufnahme; frage genau die vom Backend gelieferte nächste Angabe, rechne nie selbst TPs aus"). Tools (deterministische Actions): `weicheAnlegen(ds100, switchNumber)`, `naechsteFrage(sessionId)`, `angabeBeantworten(sessionId, questionId, answer)`, `vorschau(sessionId)`, `einreichen(sessionId)`. LLM Dev `llm:"auto"`, Prod AI-Core-Deployment.

- [ ] **Step 1: Failing test schreiben** (deterministisch, **ohne** LLM-Aufruf): Tool-Handler direkt testen — `angabeBeantworten` persistiert die Antwort und gibt die nächste Frage + Vorschau zurück; plus Transport-Smoke: A2A-Endpoint `/a2a/wizard-agent` listet die Tools (`tools/list` enthält `weicheAnlegen`…`einreichen`).
- [ ] **Step 2: Test ausführen → FAIL.**
- [ ] **Step 3: Agent-Service implementieren** (Muster `cap-mcp-agent-example`/`travel-agent-service`: schlanke Projektion, JSDoc je Action → Tool-Beschreibung, Schreiben nur über Actions).
- [ ] **Step 4: Test ausführen → PASS.**
- [ ] **Step 5: Commit** — `feat: add A2A chat agent over the rule engine`.

---

### Task 6: Write-Back-Port & ApproveService (Prüfen/Freigeben)

**Files:**
- Create: `srv/fl-port.js` (Toggle), `srv/fl-service-mock.js` (Mock), `srv/approve-service.cds`, `srv/approve-service.js`
- Test: `test/approve-service.test.js`

**Interfaces:**
- Consumes: `weiche.js` (`ableitenTps`, `validiere`); `fl-port.js`.
- Produces: `fl-port.js` exportiert `bulkCreateFunctionalLocations(tps) → { created:[tpKey], failed:[{tpKey,error}] }` (Mock bei `FL_MOCK=true`, sonst S/4HANA über `S4H_FL`). `ApproveService` `@requires:'Approver'`: `listPendingSessions()`; Read `Sessions`/`DerivedTP`; `pruefeVollstaendigkeit(sessionId) → {vollstaendig, fehlendePflicht:[]}` (alle Regel-ohne-Bedingung-TPs vorhanden **und** alle `fuerTpNoetig`-Angaben beantwortet); `approve(sessionId)` → Validierung → Write-Back → `status:'created'`, `derivedTPCount`; `reject(sessionId, reviewComment)`.

- [ ] **Step 1: Failing test schreiben:** eingereichte Session → `approve` → Mock-`bulkCreate` liefert alle `tpKey` in `created`, Session-`status:'created'`; `approve` auf `status:'open'` → Fehler **409**; `reject` setzt `status` zurück + `reviewComment`; `pruefeVollstaendigkeit` meldet fehlende Pflicht-Angabe bei lückenhafter Session.
- [ ] **Step 2: Test ausführen → FAIL.**
- [ ] **Step 3: `fl-port.js` + Mock + `approve-service` portieren** (Approve-/Reject-/Hints-Teil aus `wizard-service.js`; `_doApprove`-Logik; Statusübergänge wie Vorlage). PDF-Upload/`applyDocumentValues` bleiben **ausdrücklich** im 2. Inkrement.
- [ ] **Step 4: Test ausführen → PASS** (mit `FL_MOCK=true`).
- [ ] **Step 5: Commit** — `feat: add write-back port (mock) and ApproveService`.

---

## Nicht in diesem Plan (eigene Folgepläne)
- **UI-Plan Instandhalter** (React + UI5 Web Components, Tablet-Split-View, A2A-Chat + Live-TP-Baum).
- **UI-Plan Approver** (React + UI5 Web Components, Desktop, Liste → Detail → Freigabe + Chat-Assist + **PDF-Upload-Prüfung**).
- **Echter S/4HANA-Write-Back** (Destination `S4H_FL`, Cloud Connector A21) — Port steht bereits.
- **MTA/BTP-Deployment** (approuter, XSUAA-Rollen, AI-Core-Binding, HANA, 2× HTML5-App).
