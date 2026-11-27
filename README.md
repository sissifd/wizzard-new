# TP-Wizard — Weichenaufnahme mit AI-Unterstützung

Ein SAP CAP-Backend mit zwei React-Frontends für die regelwerkgestützte Erfassung und Prüfung von Weichen als SAP-Technische-Platz-Struktur (TP-Struktur) bei DB InfraGO.

---

## Überblick

### Fachlicher Kontext

Weichen (Eisenbahnweichen) werden in SAP als hierarchische TP-Strukturen (Technische Plätze) gepflegt. Die Ableitung der korrekten TP-Schlüssel, Positionsnummern und Planergruppen folgt einem komplexen Regelwerk. Der TP-Wizard automatisiert diese Ableitung: Der Instandhalter beantwortet ausschließlich fachliche Fragen (Betriebsstelle, Weichennummer, Grundbauform, Zustandsmerkmale), das Backend berechnet die vollständige TP-Struktur.

### Architektur

```
┌─────────────────────────────────────────────────────────────┐
│                     SAP BTP (Cloud Foundry)                 │
│                                                             │
│   ┌──────────────┐    ┌──────────────┐    ┌────────────┐   │
│   │  Instandhalter│   │   Approver   │    │ Approuter  │   │
│   │  React App   │   │  React App   │    │  (XSUAA)   │   │
│   └──────┬───────┘   └──────┬───────┘    └─────┬──────┘   │
│          │                  │                   │          │
│          └──────────────────┴──────────── ──────┘          │
│                             │                              │
│                    ┌────────▼────────┐                     │
│                    │   CAP Backend   │                     │
│                    │  (Node.js/CDS)  │                     │
│                    │                 │                     │
│                    │  WizardService  │◄─── SAP AI Core     │
│                    │  ApproveService │     (GPT-5)         │
│                    │  WizardAgent    │                     │
│                    └────────┬────────┘                     │
│                             │                              │
│                    ┌────────▼────────┐                     │
│                    │  SQLite (Dev)   │                     │
│                    │  / In-Memory    │                     │
│                    │    (Prod)       │                     │
│                    └─────────────────┘                     │
└─────────────────────────────────────────────────────────────┘
```

### Apps

| App | Rolle | Zweck |
|---|---|---|
| **Instandhalter** (`app/instandhalter`) | Instandhalter | Geführter Chat-Wizard: Weiche anlegen, Fragen beantworten, TP-Vorschau, Einreichen |
| **Approver** (`app/approver`) | Prüfer / Approver | FCL-Layout: Eingangsliste, TP-Struktur, Angaben prüfen, freigeben oder zurückweisen |

---

## Tech Stack

### Backend

| Paket | Version | Zweck |
|---|---|---|
| `@sap/cds` | ^10.2.2 | CAP Framework (CDS, OData, Auth) |
| `@cap-js/agents` | ^0.9.11 | A2A-Agent (`WizardAgentService`) für Chat-gesteuerte Weichenerfassung |
| `@sap-ai-sdk/langchain` | ^2.18.0 | `OrchestrationClient` für den Prüfassistenten (Approver) |
| `@cap-js/sqlite` | ^3.1.3 | Lokale Entwicklung + In-Memory für CF-Deployment |

### Frontend (beide Apps)

| Paket | Version | Zweck |
|---|---|---|
| React | 19 | UI-Framework |
| Vite | 6 | Build-Tool + Dev-Server |
| TypeScript | 5 | Sprache |
| `@ui5/webcomponents-react` | ~2.29.x | SAP Fiori Horizon UI-Komponenten |
| `@tpw/shared` | workspace | Gemeinsame Typen, API-Clients, ChatBubble |

---

## Verzeichnisstruktur

```
tp-wizard-new/
├── srv/                        # CAP Service-Implementierungen
│   ├── wizard-service.cds      # WizardService (Sessions, Antworten, Vollständigkeit)
│   ├── wizard-service.js       # Handler: createSession, submitAnswer, getNextQuestion …
│   ├── wizard-agent-service.cds # A2A-Agent-Wrapper
│   ├── wizard-agent-service.js  # Handler: deepAgent → LLM-gesteuerte Weichenerfassung
│   ├── approve-service.cds     # ApproveService (Prüfung, Freigabe, Ablehnung)
│   ├── approve-service.js      # Handler: approve, reject, askAssistant …
│   ├── fl-port.js              # FL Write-Back-Port (SAP-Schreibzugriff, mock-fähig)
│   ├── fl-service-mock.js      # Mock-Implementierung für FL_MOCK=true
│   └── lib/
│       ├── engine.js           # Regelwerk-Engine (TP-Ableitung aus Catalog + Antworten)
│       ├── weiche.js           # Weichen-Utilities (ableitenTps, validiere, normalisiereWert)
│       └── katalog.js          # Katalog-Lader (CSV-Parsing für Eingaben + Regeln)
├── db/
│   ├── schema.cds              # Datenmodell: WizardSession, SessionAnswer, DerivedTP
│   └── data/                   # CSV-Seed-Daten (Katalog, Regeln, Einbauorte)
├── app/
│   ├── shared/                 # @tpw/shared Workspace-Paket
│   │   └── src/
│   │       ├── api/            # WizardApi, ApproveApi (fetch-basiert)
│   │       ├── domain/tp.ts    # TP-Schlüssel-Utilities
│   │       ├── i18n/           # t() Hilfsfunktion
│   │       └── ui/ChatBubble.tsx
│   ├── instandhalter/          # React App 1: Weichenerfassung
│   │   └── src/
│   │       ├── components/
│   │       │   ├── Shell.tsx          # App-Shell (ThemeProvider, Routing)
│   │       │   ├── ChatPanel.tsx      # Haupt-Chat-Wizard
│   │       │   ├── QuestionCard.tsx   # Aktuelle Frage (Tags + Text + Vorgabe)
│   │       │   ├── AnswerBar.tsx      # Antwort-Buttons (JaNein / Auswahl / Zahl / …)
│   │       │   ├── ChatInput.tsx      # Texteingabe mit Mikrofon-Icon
│   │       │   ├── TpPanel.tsx        # TP-Struktur-Vorschau (rechte Seite)
│   │       │   ├── TpTree.tsx         # Tree-Darstellung der abgeleiteten TPs
│   │       │   ├── MySwitchesPanel.tsx # "Meine Weichen"-Liste
│   │       │   ├── StartForm.tsx      # Ersterfassung (DS100, Weichenr., Bauform)
│   │       │   └── SubmitDialog.tsx   # Einreichen-Bestätigung
│   │       └── state.ts              # Zustandsmodell + Reducer
│   ├── approver/               # React App 2: Prüfung & Freigabe
│   │   └── src/
│   │       ├── components/
│   │       │   ├── Shell.tsx              # App-Shell
│   │       │   ├── SessionList.tsx        # Eingangs-Liste (submitted/editing)
│   │       │   ├── DetailHeader.tsx       # Weichen-Header mit Status-Tag
│   │       │   ├── TpTreeApprover.tsx     # TP-Struktur mit Erklären-Funktion
│   │       │   ├── AssistantPanel.tsx     # Prüfassistent-Chat (GPT-5 via AI Core)
│   │       │   ├── ApproveDialog.tsx      # Freigabe-Dialog
│   │       │   ├── RejectDialog.tsx       # Zurückweisen-Dialog
│   │       │   ├── EditAnswerDialog.tsx   # Antwort-Korrektur
│   │       │   └── tabs/                  # Angaben / Hinweise / Verlauf
│   │       └── state.ts                  # Zustandsmodell + Reducer
│   └── approuter/              # Standalone Approuter (BTP)
│       ├── xs-app.json
│       └── package.json
├── Regelwerk/                  # Fachliche Dokumentation
│   ├── README.md               # Regelwerk-Beschreibung
│   └── pruefbericht.md
├── design/tp-wizard-design/    # UI-Design-Handoff (verbindliche Vorgaben)
├── mta.yaml                    # MTA-Deployment-Deskriptor (CF / BTP)
├── xs-security.json            # XSUAA-Konfiguration (no roles — authenticated-user)
└── package.json                # Root-Package + CDS-Konfiguration
```

---

## Lokale Entwicklung

### Voraussetzungen

- Node.js ≥ 22
- `@sap/cds-dk` global installiert (`npm i -g @sap/cds-dk`)
- SAP AI Core Credentials (für LLM-Features)

### Setup

```bash
git clone https://github.tools.sap/I747717/final-weichen-wizzard.git
cd final-weichen-wizzard

# Backend-Abhängigkeiten
npm install

# Frontend-Abhängigkeiten
npm install --prefix app --workspaces
```

### AI Core konfigurieren

Erstelle eine `default-env.json` im Root-Verzeichnis (wird von `.gitignore` ausgeschlossen):

```json
{
  "VCAP_SERVICES": {
    "aicore": [{
      "label": "aicore",
      "credentials": {
        "clientid": "<your-clientid>",
        "clientsecret": "<your-clientsecret>",
        "url": "<your-auth-url>",
        "serviceurls": {
          "AI_API_URL": "<your-ai-api-url>"
        }
      }
    }]
  }
}
```

Das aktive Deployment (`gpt-5.5`) ist in `package.json` unter `cds.requires.llm` konfiguriert:

```json
"llm": {
  "kind": "aicore",
  "model": "gpt-5.5",
  "deploymentId": "<deployment-id>",
  "params": { "max_tokens": 4096 }
}
```

### Backend starten

```bash
npm start
# oder mit Auto-Reload:
npx cds-tsx watch
```

Der Backend-Server läuft auf `http://localhost:4004`.

Verfügbare Endpunkte:
- `GET /wizard/WizardSession` — Sessions
- `POST /wizard/createSession` — Neue Weiche anlegen
- `POST /wizard/submitAnswer` — Antwort einreichen
- `POST /approve/listPendingSessions` — Einreichungen für Prüfer
- `POST /approve/approve` — Weiche freigeben
- `POST /approve/reject` — Weiche zurückweisen
- `POST /approve/askAssistant` — Prüfassistent (AI Core GPT-5)
- `POST /a2a/wizard-agent` — A2A-Chat-Endpoint (JSON-RPC)

### Frontend starten

```bash
# Instandhalter-App (http://localhost:5173)
npm run dev --prefix app/instandhalter

# Approver-App (http://localhost:5174)
npm run dev --prefix app/approver
```

### Mock-Benutzer (Entwicklung)

| Benutzer | Passwort | Rolle |
|---|---|---|
| `instandhalter` | `initial` | Instandhalter |
| `approver` | `initial` | Approver |

FL-Write-Back ist standardmäßig gemockt (`FL_MOCK=true` in `fl-port.js`). Das Mock gibt erfolgreiche Rückmeldungen zurück, ohne echte SAP-Systeme zu kontaktieren.

---

## Fachlicher Ablauf

```
Instandhalter                 Backend                    Approver
     │                           │                           │
     │  createSession(DS100,      │                           │
     │   Weichenr., Bauform)     │                           │
     │──────────────────────────►│                           │
     │◄─────────── sessionId ────│                           │
     │                           │                           │
     │  submitAnswer(questionId,  │                           │
     │   answer)                 │                           │
     │──────────────────────────►│                           │
     │◄── nextQuestion, tpPreview│                           │
     │      (TP-Ableitung läuft  │                           │
     │       im Backend)         │                           │
     │                           │                           │
     │  [n weitere Fragen ...]   │                           │
     │                           │                           │
     │  bulkSubmitWithDefaults() │                           │
     │  oder manuell: submit()   │                           │
     │──────────────────────────►│                           │
     │                           │  status = "submitted"     │
     │                           │──────────────────────────►│
     │                           │                           │
     │                           │  listPendingSessions()    │
     │                           │◄──────────────────────────│
     │                           │──────────────────────────►│
     │                           │                           │
     │                           │  pruefeVollstaendigkeit() │
     │                           │◄──────────────────────────│
     │                           │                           │
     │                           │  approve() / reject()     │
     │                           │◄──────────────────────────│
     │                           │  → bulkCreateFL (SAP)     │
```

---

## AI-Integration

### Instandhalter — A2A-Chat (WizardAgentService)

Der Chat-Wizard nutzt `@cap-js/agents` für eine A2A-Session mit dem Backend:

- **Endpoint:** `POST /a2a/wizard-agent` (JSON-RPC 2.0)
- **Modell:** GPT-5.5 via SAP AI Core (Deployment `d5b0171b7f054977`)
- **Funktion:** Der Agent interpretiert Freitext-Eingaben und ruft intern `createSession`, `submitAnswer` etc. auf
- **Session-Kontinuität:** Der `contextId` wird clientseitig gespeichert und bei jedem Request mitgeschickt

Wenn der Nutzer die Betriebsstelle, Weichennummer und Grundbauform als Freitext eingibt (z.B. "NI, Weiche 2006, EWR"), extrahiert der Agent die Daten und legt die Session automatisch an.

### Approver — Prüfassistent (OrchestrationClient)

Der Prüfassistent nutzt `@sap-ai-sdk/langchain` direkt:

```javascript
const client = new OrchestrationClient(
  { promptTemplating: { model: { name: 'gpt-5.5', params: { max_tokens: 2048 } } } },
  { streaming: false, maxRetries: 0 }
);
const response = await client.invoke([
  { role: 'system', content: systemPrompt }, // Weichen-Kontext + abgeleitete TPs + Vorgaben-Status
  { role: 'user', content: question },
]);
```

Der System-Prompt enthält Weichenparameter, abgeleitete TPs (max. 20) und eine **nach Quellen aufgeschlüsselte Angaben-Übersicht** (bestätigt vs. unbestätigte Vorgaben), damit der Prüfassistent korrekt über offene Vorgaben informieren kann.

---

## Datenmodell

```cds
entity WizardSession {
  key sessionId     : UUID;
      ds100         : String;        // Betriebsstelle (z.B. "NI")
      switchNumber  : String;        // Weichennummer (z.B. "W2006")
      basicForm     : String;        // Grundbauform (z.B. "EWR")
      status        : String;        // new | interview | submitted | editing | approved | created | failed
      answersJson   : LargeString;   // JSON-Array der Antworten (Legacy-Feld)
      derivedTPCount: Integer;       // Anzahl abgeleiteter TPs
      createdBy     : String;        // SAP-User-ID
      createdAt     : Timestamp;
      submittedAt   : Timestamp;
      approvedAt    : Timestamp;
      reviewComment : String;        // Rückgabe-Kommentar beim Zurückweisen
}

entity SessionAnswer {
  key session       : Association to WizardSession;
  key questionId    : String;
      questionText  : String;
      area          : String;
      answer        : String;
      source        : String;        // human-confirmed | agent-default | agent-proposed | thomas-edited
      herkunft      : String;
      agentProposal : String;
}

entity DerivedTP {
  key session       : Association to WizardSession;
  key tpKey         : String;        // SAP TP-Schlüssel (z.B. "ZUBA-VE-01VSLL")
      posNr         : String;
      tpLabel       : String;
      area          : String;
      level         : Integer;
      parentTpKey   : String;
      isAutomatic   : Boolean;       // true = regelwerkautomatisch, false = optional
      planergruppe  : String;
      klassen       : String;
      regel         : Integer;
      muster        : String;
}
```

---

## BTP-Deployment

### Voraussetzungen

- MBT Build Tool: `npm install -g mbt`
- CF CLI mit BTP-Login
- Folgende BTP-Services entitelt und im Space verfügbar:
  - `xsuaa` (Plan: `application`)
  - `aicore` (Plan: `extended`)
  - `html5-apps-repo` (Pläne: `app-host`, `app-runtime`)

### Build & Deploy

```bash
# Build
mbt build

# Deploy
cf login -a <api-endpoint> -o <org> -s <space>
cf deploy mta_archives/tp-wizard_1.0.0.mtar
```

### MTA-Struktur

| Modul | Typ | Beschreibung |
|---|---|---|
| `tp-wizard-srv` | Node.js | CAP Backend |
| `tp-wizard-approuter` | Approuter | Standalone Approuter mit XSUAA |
| `tp-wizard-instandhalter` | HTML5 | Instandhalter React App |
| `tp-wizard-approver-app` | HTML5 | Approver React App |
| `tp-wizard-html5-deployer` | Content | Deployer für HTML5-Repository |

### XSUAA

Die Anwendung verwendet keine Rollen — Zugriff für alle authentifizierten Nutzer (`authenticated-user`). `@requires: 'authenticated-user'` in allen CDS-Service-Definitionen.

> **Hinweis:** Für den ersten Deployment-Test wird SQLite In-Memory verwendet (`[production]`-Profil in `package.json`). Daten gehen bei App-Restart verloren. Für Produktion ist HANA Cloud (HDI-Deployer) einzubinden.

---

## Tests

```bash
# Backend-Tests
npm test

# Einzelne Test-Suite
npx jest test/wizard-service.test.js
```

Tests nutzen `@cap-js/cds-test` mit SQLite In-Memory. Keine echten AI-Core-Calls in Tests.

---

## Regelwerk

Das Weichen-Regelwerk liegt in `db/data/` als CSV-Dateien:

| Datei | Inhalt |
|---|---|
| `tp.wizard.Eingaben.csv` | Fragen-Katalog (ID, Frage, Bereich, Typ, Optionen, Vorgabe, Pflicht-Flag) |
| `tp.wizard.Regeln.csv` | Ableitungsregeln (Wenn Bedingung → TP-Schlüssel) |
| `tp.wizard.Einbauorte.csv` | Zulässige Einbauort-Codes (FORLA-Nummern) |

Die Regelwerk-Engine (`srv/lib/engine.js`, `srv/lib/weiche.js`) wertet diese Tabellen aus und berechnet daraus die vollständige TP-Struktur. Golden-Cases:
- `NI / W2006 / EWR` → 25 TPs
- `NRB / W806 / EWR` → 110 TPs

---

## Bekannte Einschränkungen

- Nur Grundbauform **EWR** hat ein vollständiges Regelwerk. EWL zeigt die Engine-Fehlermeldung.
- SQLite In-Memory verliert alle Daten beim App-Restart (für initiales CF-Deployment).
- Der FL-Write-Back-Port ist gemockt (`FL_MOCK=true`); echter SAP-Schreibzugriff erfordert RFC/BAPI-Anbindung.
- GPT-5/5.5 (Reasoning-Modelle) liefern manchmal leere `content`-Felder; der Code enthält Fallbacks auf `additional_kwargs.reasoning_summary` und `additional_kwargs.reasoning`.

---

## Changelog

### 2026-11-27

**AI Core & Prüfassistent:**
- LLM-Modell von `gpt-5` auf `gpt-5.5` aktualisiert (Deployment `d5b0171b7f054977`)
- Prüfassistent System-Prompt erweitert: Angaben werden jetzt nach Quelle aufgeschlüsselt (bestätigt vs. unbestätigte Vorgaben), sodass der Chatbot korrekt über offene Vorgaben informiert
- Fallback-Logik für leere LLM-Antworten verbessert

**Instandhalter Chat-UX:**
- Fragen bleiben jetzt als Bot-Bubbles im Chat-Verlauf sichtbar (vorher verschwanden sie nach Beantwortung)
- Vorgabewerte (💡) und Antwortoptionen werden direkt in der Chat-Bubble angezeigt
- Chat-Panel hat jetzt eine fixe Höhe und scrollt intern (kein unendliches Wachstum mehr)
- TP-Panel rechts scrollt unabhängig vom Chat

**Deployment:**
- `xs-security.json`: Redirect-URI für `eu11` hinzugefügt
- `mta.yaml`: HTML5-Deployer und Approuter-Konfiguration für CF-Deployment optimiert
- `@cap-js/sqlite` nach `dependencies` verschoben (benötigt für SQLite in-memory in CF)

---

## Lizenz

Internes SAP-Projekt — DB InfraGO / CIS. Nicht zur externen Weitergabe bestimmt.
