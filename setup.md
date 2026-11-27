# Setup & Deployment Guide

## Voraussetzungen

- Node.js ≥ 22
- SAP Business Application Studio (BAS) oder lokale Entwicklungsumgebung
- Zugriff auf einen BTP-Subaccount mit folgenden entitleten Services:

| Service | Plan |
|---|---|
| `xsuaa` | `application` |
| `aicore` | `extended` |
| `html5-apps-repo` | `app-host` |
| `html5-apps-repo` | `app-runtime` |

---

## 1. Repository klonen & Abhängigkeiten installieren

```bash
git clone https://github.com/sissifd/wizzard-new.git
cd wizzard-new

# Backend-Abhängigkeiten
npm install

# Alle Frontend-Workspaces (instandhalter, approver, shared)
npm install --prefix app --workspaces
```

---

## 2. AI Core Credentials konfigurieren

Die Datei `default-env.json` ist gitignored und muss manuell angelegt werden.  
Die Credentials findest du im BTP Cockpit → Subaccount → Service Instances → AI Core → Service Keys.

Erstelle `default-env.json` im Root-Verzeichnis:

```json
{
  "VCAP_SERVICES": {
    "aicore": [{
      "label": "aicore",
      "credentials": {
        "clientid": "<clientid aus Service Key>",
        "clientsecret": "<clientsecret aus Service Key>",
        "url": "<url aus Service Key>",
        "serviceurls": {
          "AI_API_URL": "<AI_API_URL aus Service Key>"
        }
      }
    }]
  }
}
```

> Diese Datei **niemals committen** — sie ist in `.gitignore` eingetragen.

---

## 3. CDS Toolkit prüfen

```bash
# Prüfen ob vorhanden (BAS hat es meist vorinstalliert)
cds --version

# Falls nicht vorhanden:
npm install -g @sap/cds-dk
```

---

## 4. Lokal starten

Drei separate Terminals öffnen:

**Terminal 1 — Backend (Port 4004):**
```bash
npx cds watch
```

**Terminal 2 — Instandhalter App (Port 5173):**
```bash
npm run dev --prefix app/instandhalter
```

**Terminal 3 — Approver App (Port 5174):**
```bash
npm run dev --prefix app/approver
```

### Hinweise für BAS

- Ports über das **Ports-Panel** (unten links in BAS) als "Open in New Tab" öffnen.
- Die Vite-Proxies leiten `/wizard`, `/approve` und `/a2a` intern an Port 4004 weiter — keine zusätzliche Konfiguration nötig.
- Mock-Benutzer für die lokale Entwicklung:

| Benutzer | Passwort | Rolle |
|---|---|---|
| `instandhalter` | `initial` | Instandhalter |
| `approver` | `initial` | Approver |

---

## 5. Deployment auf SAP BTP (Cloud Foundry)

### MBT installieren (einmalig)

```bash
npm install -g mbt
mbt --version
```

### CF Login

```bash
cf login -a https://api.cf.<region>.hana.ondemand.com
# Beispiel EU10:
cf login -a https://api.cf.eu10.hana.ondemand.com
```

Org und Space auswählen.

### Build & Deploy

```bash
# Frontends bauen und MTA-Archiv erstellen
mbt build

# Auf CF deployen
cf deploy mta_archives/tp-wizard_1.0.0.mtar
```

> Für das CF-Deployment wird **keine** `default-env.json` benötigt — der AI Core Service wird automatisch über die `tp-wizard-aicore` Resource in `mta.yaml` gebunden.

### Nach dem Deployment

```bash
# App-Status prüfen
cf apps

# Logs beobachten
cf logs tp-wizard-srv --recent
```

---

## Projektstruktur (Kurzübersicht)

```
tp-wizard-new/
├── srv/                  # CAP Backend (WizardService, ApproveService, WizardAgentService)
├── db/                   # Datenmodell (schema.cds) + TP-Regelwerk (CSV)
├── app/
│   ├── instandhalter/    # React App: Chat-Wizard (Port 5173)
│   ├── approver/         # React App: Prüfung & Freigabe (Port 5174)
│   ├── shared/           # Gemeinsame Typen, API-Clients, UI-Komponenten
│   └── approuter/        # Standalone Approuter (BTP)
├── mta.yaml              # MTA-Deployment-Deskriptor
├── xs-security.json      # XSUAA-Konfiguration
├── default-env.json      # AI Core Credentials — GITIGNORED, manuell anlegen
└── README.md             # Vollständige Projektdokumentation
```

---

## Bekannte Einschränkungen

- **SQLite In-Memory (CF):** Daten gehen bei App-Restart verloren. Für Produktion ist HANA Cloud einzubinden.
- **FL Write-Back gemockt:** `FL_MOCK=true` in `srv/fl-port.js` — kein echter SAP-Schreibzugriff.
- **Nur Grundbauform EWR:** Hat ein vollständiges Regelwerk. EWL zeigt eine Fehlermeldung.
