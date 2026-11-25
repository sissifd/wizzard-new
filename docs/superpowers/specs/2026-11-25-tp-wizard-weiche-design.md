# TP-Wizard Weiche — Design

**Stand:** 2026-11-25 · **Status:** Entwurf zur Freigabe · **Domäne:** SAP CAP (Node) + BTP, DB InfraGO

> Ablageort: nicht-Git-Projekt `tp-wizard-new`; dieses Dokument liegt unter
> `docs/superpowers/specs/`. Es ist (noch) nicht committet, da das Projekt kein Git-Repo ist.

---

## 1. Zweck & Warum

Weichen-Stammdaten bei DB InfraGO haben hohe Fehlerquoten: Feld- und Büropersonal kennt die
Systematik der SAP-Technischen-Plätze (TP) der neuen WE-Struktur (Forla) nicht mehr. Die Generation,
die physische Bauteile **und** SAP-Schlüssel kannte, geht in Rente; neue Mitarbeitende kennen den
Gleisbau, aber nicht die Schlüssellogik.

Der TP-Wizard ersetzt die fehleranfällige manuelle Eingabe durch einen **geführten Chat**, der in
Klartext-Sprache fragt und die korrekte TP-Hierarchie aus einem **geprüften Regelwerk** ableitet.
Zwei Rollen:

- **Instandhalter** (Tablet): legt im Chat eine Weiche an. Pflicht-TPs entstehen automatisch,
  optionale werden nur bei Bedarf abgefragt. Split-View mit Live-Vorschau der TPs.
- **Operativer Prüfer / Approver** (Desktop): prüft die Anlage, bekommt Chat-Unterstützung
  („sind alle Pflicht-TPs erfasst?"), kann zusätzlich manuell per **PDF-Upload** gegen eine
  händisch erfasste Fertigmeldung prüfen, und gibt frei. Freigabe schreibt die TPs nach S/4HANA.

Das LLM **führt** nur das Gespräch; es **rechnet die TPs nie selbst aus**. Die Ableitung ist
deterministisch und gegen zwei geprüfte Beispielweichen getestet.

## 2. Ziele / Nicht-Ziele / Anti-Ziele

**Ziele**
- ≥ 90 % der TPs nach einem vollständigen Wizard-Lauf korrekt; Nacharbeit ≤ 10–20 %
  (**Produktionsziel Q1 2027**; Abnahme des Inkrements = exakte Reproduktion der beiden
  Golden-Weichen, s. u.).
- Deterministische Engine erzeugt für die Golden-Eingaben exakt die Soll-TPs:
  `NI_W2006` → 25 TPs, `NRB_W806` → 110 TPs (Abgleich gegen `Regelwerk/ergebnis-*.csv`).
- Chat-first für beide Rollen, LLM über AI Core (**im Ziel-Subaccount freigeschaltet**).
- Zwei getrennte Apps, **beide UI5 Web Components + React**: Instandhalter (Tablet, Chat-Split-View)
  und Approver (Desktop).
- Freigabe schreibt TP-Struktur per Bulk nach S/4HANA — **im ersten Inkrement gemockt** hinter
  einem Port, echter Aufruf später einsteckbar.
- Lauffähig auf SAP BTP (Cloud Foundry, MTA, XSUAA, AI Core, Destination).

**Nicht-Ziele**
- `@cap-js/ai` / SAP-RPT-1 Formular-Empfehlungen (stammen nur aus dem Beispiel; entfallen).
- **Fiori Elements** — beide Apps sind UI5-Web-Components-+-React; keine annotationsgetriebene
  FE-Oberfläche.
- Andere Grundbauformen als **EWR** (einfache Weiche rechts) — nur dafür existiert Regelwerk.
- Rückbaustatus-Logik über die reine Eingabe hinaus (laut Regelwerk nicht im Scope).
- Echter Cloud-Connector/A21-Schreibzugriff im ersten Inkrement (extern blockiert, s. §8).

**Anti-Ziele** (würden das Projekt zum Fehlschlag machen, auch wenn es „läuft")
- Das LLM leitet TPs selbst ab oder überspringt Pflichtangaben → Korrektheit nicht mehr garantiert.
- SAP-Schlüssel-Systematik wird dem Nutzer zugemutet → der Wizard verfehlt seinen Zweck.
- Regelwerk-Logik wird in Code dupliziert statt aus den CSVs/der Excel gespeist → Pflege bricht.

## 3. Rahmenbedingungen (Constraints)

- **Regelwerk ist die Quelle der Wahrheit.** `Regelwerk/Regelwerk-EWR.xlsx` → `pruefung.py` erzeugt
  `Regelwerk/csv/*.csv` (Eingaben, Regeln, Bedingungen, ForlaPlaetze, GoldenEingaben) und die
  `ergebnis-*.csv`. Die CAP-Engine baut das Team selbst; `pruefung.py` ist **Prüf-Orakel**, kein
  Engine-Vorbild.
- **Deterministische Engine:** keine DB-/Netz-/Zeit-/Zufallszugriffe in der Ableitung
  (Invariante der Golden-Tests).
- **Plugin-Reife:** `@cap-js/agents` ist Gamma (pre-1.0) — Versionen pinnen; kein Produktions-SLA.
- **Versionen vor Projektanlage mit `npm view` verifizieren** (CLAUDE.md). Das Beispiel-Framework
  pinnt `@sap/cds` 10.2.2, `@cap-js/agents` 0.9.11, `@cap-js/mcp` 1.5.0 — als Ausgangspunkt, nicht
  blind übernehmen.
- **BTP:** HANA in Prod, SQLite in Dev; XSUAA-Auth (Dev gemockt); MTA-Deployment nach CF.
- **Sprache:** Fachbegriffe und UI in Deutsch; Schlüssel/IDs technisch (englisch) wo etabliert.

## 4. Betrachtete Bauwege (Approaches)

### 4.1 App-Topologie & UI-Stack — **gewählt: zwei React-Apps (UI5 Web Components)**
- *Verworfen:* eine rollengeschaltete App; **Fiori Elements** für den Approver (zu wenig
  Gestaltungsfreiheit für Chat + Baum).
- **Gewählt:** zwei getrennte Apps, **beide UI5 Web Components + React**: **Instandhalter**
  (Tablet, Chat-Split-View) und **Approver** (Desktop, Prüf-/Freigabe-Oberfläche mit Chat-Assist +
  PDF-Upload). Beide greifen auf **ein** CAP-Backend zu. Die beiden Vorgänger-UIs sind ebenfalls
  React/Vite — Vorlage zum Lernen, Neubau auf UI5 Web Components.

### 4.2 Dialogführung — **gewählt: deterministischer Interview-Controller**
- *Verworfen:* LLM entscheidet frei anhand des Katalogs, was gefragt wird → Halluzinations- und
  Pflichtfeld-Risiko (im Business-Doc explizit genannt).
- **Gewählt:** Die Engine berechnet die nächste offene, sichtbare, nicht abgeleitete Pflicht-Angabe
  (`naechsteFrage`/`offeneAngaben`), wendet Vorgaben automatisch an, überspringt abgeleitete Angaben.
  Das LLM ist die **sprachliche Hülle**: formuliert Fragen natürlich, parst Antworten in den
  getippten Wert, bestätigt. Korrektheit bleibt in der Engine.

### 4.3 Engine-Herkunft — **gewählt: frischer JS-Port der bewährten Engine**
- *Verworfen:* `pruefung.py` als Engine verwenden (ist das Orakel, nicht die Laufzeit).
- **Gewählt:** `srv/lib/engine.js` + `weiche.js` + `katalog.js` aus der Vor-Arbeit (`tp-wizard-cap`)
  sauber nach neuem Namespace portieren; gegen `ergebnis-*.csv` als Golden-Tests absichern. Datenmodell,
  Engine und Write-Back-Port der Vor-Arbeit nutzen bereits `tp.wizard` und sind direkt portierbar.

### 4.4 Write-Back — **gewählt: Port mit Mock-Implementierung**
- **Gewählt:** Interface `FunctionalLocationWriter.bulkCreate(tps)`. Mock-Impl protokolliert/merkt
  sich die Anlage; echte Impl ruft S/4HANA `API_FUNCTIONALLOCATION` (OData) über Destination.
  Umschaltbar über CDS-`requires`-Konfiguration. Entspricht `fl-service.js` der Vor-Arbeit.

### 4.5 Sicherheit — **gewählt: Muster des Beispiel-Frameworks (`cap-mcp-agent-example`)**
Entsprechend der Vorlage aus dem neuen Git: `@requires` je Service (rollenbasiert); **Schreiben nur
über explizite Aktionen** (inhärente Bestätigungsgrenze); `query`/Lese-Tool SELECT-only; CDS-Projektion
als Datengrenze (nur die schlanke Projektion ist für den Agenten sichtbar); Nachrichten-Quota
(`maxIncomingMessageLength`). Dazu die domänenspezifische **verbatim-Zitatprüfung** (`weiche.js`) für
die PDF-Prüfung. — *Nicht* der bespoke Prompt-Injection-Detektor des alten **Python**-Agenten; falls
dieser doch gewünscht ist, als Zusatz nachrüstbar.

## 5. Architektur & Festlegungen

```
Instandhalter (Tablet)                 Approver (Desktop)
React + UI5 Web Components             React + UI5 Web Components
Chat-Split-View                       Prüf-/Freigabe + Chat + PDF-Upload
  │ A2A-Chat + OData-Vorschau            │ A2A-Chat + OData + PDF-Upload
  ▼                                      ▼
┌───────────────────────── CAP Node-Backend (BTP) ─────────────────────────┐
│  WizardAgentService (@agent, A2A)   WizardService (OData)   ApproveService │
│        │ Tools über Engine                │                      │        │
│        └──────────────┬───────────────────┴──────────────────────┘        │
│                       ▼                                                    │
│   srv/lib/engine.js (rein)   srv/lib/weiche.js (CAP-Glue)   katalog.js     │
│                       │                                                    │
│   Katalog (read-only): Eingaben · Regeln · Bedingungen · ForlaPlaetze      │
│   Transaktional: WizardSession · SessionAnswer · DerivedTP                 │
│                       │                                                    │
│   FunctionalLocationWriter (Port):  Mock  ⇄  S/4HANA OData (später)        │
│   AI Core (LLM): dev llm:"auto" · prod Gen-AI-Hub Deployment               │
└────────────────────────────────────────────────────────────────────────┘
```

### 5.1 Datenmodell (Namespace `tp.wizard`, aus der Vor-Arbeit übernehmbar)
- **Katalog (read-only, aus Regelwerk-CSVs geseedet):**
  - `Eingaben` (`ID`, `bereich`, `frage`, `typ`, `werte`, `sichtbarWenn`, `formel`, `vorgabe`,
    `hauptquelle`, `fuerTpNoetig`, `beleg`)
  - `Regeln` (`nr`, `bereich`, `muster`, `eltern`, `anzahl`, `start`, `giltFuer`, `beleg`; Composition
    `bedingungen`; plus `kundenliste` A/O für Pflicht/Optional)
  - `Bedingungen` (`regel`, `pos`, `angabe`, `operator`, `wert`)
  - `ForlaPlaetze` (`muster`, `positionsnummer`, `bezeichnung`, `klassen`, `planergruppe`)
- **Transaktional:**
  - `WizardSession` (`sessionId`, `ds100`/Betriebsstelle, `switchNumber`, `basicForm`=EWR, `status`,
    `fertigmeldung` = extrahierter PDF-Text, Zeitstempel, `derivedTPCount`, `creationResult`)
  - `SessionAnswer` (`questionId`, `answer`, `source`, `herkunft`, `beleg`)
  - `DerivedTP` (Snapshot: `tpKey`, `posNr`, `tpLabel`, `area`, `level`, `parentTpKey`, `isAutomatic`,
    `planergruppe`, `klassen`, `regel`, `muster`)

### 5.2 Engine (`srv/lib/engine.js`, rein) — portiert
Entry: `ableiten(katalog, kopf, angaben) → { plaetze, angaben, offeneAngaben, hinweise }`.
Ablauf: Rohwerte → Vorgaben → abgeleitete Formel-Angaben → Regeln (sortiert nach `nr`, Wurzel seedet
Platz `''`) → Schlüssel (`BST` auf 7 mit `-`, `WE`, Nummer rechtsbündig mit `-`, Suffix) → Forla-Lookup
für Bezeichnung/Position/Planergruppe → Baumreihenfolge/Level. Bedingungsgrammatik `angabe OP wert
[UND …]`, Operatoren `EQ NE IN BT GE GT LE LT HAS`, `@angabe`-Verweis, dreiwertig (`true|false|null`,
`false` schlägt fehlend). **Golden-Tests** gegen `ergebnis-NI_W2006.csv` (25) und
`ergebnis-NRB_W806.csv` (110).

### 5.3 Services
- **WizardAgentService** (`@agent`, A2A, Node-LLM): konversationelle Tools über dieselbe Engine —
  `weicheAnlegen(ds100, switchNumber)`, `naechsteFrage`, `angabeBeantworten`, `vorschau`,
  `optionaleAbfragen`, `einreichen`. Chat-first für den Instandhalter.
- **WizardService** (OData): deckt die Agent-Tools zusätzlich als Aktionen ab, liefert die
  TP-Vorschau (`DerivedTP`) für die Split-View, speichert `SessionAnswer`. LLM-unabhängig nutzbar.
- **ApproveService** (OData, `@requires` Approver-Rolle): `listPendingSessions`, Detailansicht mit
  TP-Baum, `uploadFertigmeldung` (PDF-Text), `applyDocumentValues` (verbatim-Zitatprüfung),
  `pruefeVollstaendigkeit` (alle Pflicht-/A-TPs und Pflichtangaben erfasst?), `approve`/`reject`,
  Freigabe ruft den Write-Back-Port.
- **Approver-Chat-Assist:** derselbe Agent mit Prüf-Tools (Vollständigkeit, Erklärung, Zitatabgleich).

### 5.4 PDF-Prüfung (manuelle Prüfung des Approvers)
Die Fertigmeldungen liegen **digital (born-digital)** vor → einfacher Textextrakt (z. B. `pdf-parse`),
**kein OCR**. PDF → Text → als `fertigmeldung` an der Session speichern. Agent/Prüfer schlägt
`{angabe, wert, textstelle}` vor; das Backend übernimmt einen Wert **nur**, wenn die `textstelle`
wörtlich (normalisiert) in der Fertigmeldung vorkommt und der Wert zum Typ passt
(`uebernehmeDokumentwerte`). So wird die händisch erfasste Erfassung gegen die abgeleitete Struktur
gespiegelt.

### 5.5 AI Core / LLM
AI Core ist im Ziel-Subaccount freigeschaltet. Dev: `llm: "auto"` (nutzt das aktuelle Claude-Modell,
**kein AI Core nötig**). Prod: AI-Core-Binding + Generative-AI-Hub Deployment-ID. `@cap-js/agents` löst
das Modell auf. Nachricht-Quota wie im Beispiel. Die OData-Aktionen des WizardService bleiben
LLM-unabhängig nutzbar.

### 5.6 Auth / Rollen / BTP
XSUAA mit zwei Rollen (`Instandhalter`, `Approver`/Operativ), `@requires` je Service. Dev: gemockte
Nutzer. Beide React-Builds werden als **HTML5-Apps über den App-Router** ausgeliefert. Deployment als
**MTA** (approuter · srv · db/HANA · xsuaa · aicore · destination · 2× html5-app) nach Cloud Foundry.
SQLite in Dev, HANA in Prod.

### 5.7 Zwei UIs (beide React + UI5 Web Components)
- **Instandhalter (Tablet):** Split-View — links Chat (A2A), rechts Live-TP-Baum mit A/O-Kennzeichnung
  und Zählern (Pflicht/optional). „Einreichen" übergibt an den Approver.
- **Approver (Desktop):** Liste offener Sessions → Detailansicht mit TP-Baum, inline editierbaren
  Angaben, Chat-Assist, PDF-Upload, Hinweis-Liste (gesetzte Defaults prüfen), Freigabe/Ablehnen.
  Freigabe → Write-Back-Port.
- **Look:** Fiori-Horizon-Designsprache über das UI5-Web-Components-Theme; Look vor dem Coden als
  Mockup festzurren (Figma oder Fiori-Horizon-HTML-Mockup).

## 6. Was dem Builder überlassen bleibt
- Konkrete CDS-Feldnamen/-typen und finale Namensübernahme aus der Vor-Arbeit (`tp.wizard`).
- PDF-Textextraktion: Bibliothek (born-digital → z. B. `pdf-parse`); Zitatprüfung bleibt verbatim.
- Agent-Tool-Vertrag im Detail und Agent-/System-Instructions (Prompt-Text).
- Genaue Definition „Vollständigkeit" im Approver-Check (Vorschlag: alle `A`-TPs vorhanden **und**
  alle Pflichtangaben `fuerTpNoetig` beantwortet).
- Test-Harness-Aufbau (`cds.test()` + SQLite), CSV-Seed-Benennung je Namespace, React-Build-Toolchain
  (Vite) und Einbindung in den App-Router.

## 7. Erstes Inkrement (Walking Skeleton)
CAP-Backend + Regelwerk-CSVs geseedet + Engine mit grünen Golden-Tests + Agent (chat-first) +
Instandhalter-Split-View (Anlage bis Vorschau) + Approver-React-App (Liste → Freigabe) + Write-Back
**gemockt**. PDF-Prüfung als zweiter Schritt (digital, `pdf-parse`).

## 8. Offene Punkte (nicht blockierend fürs Bauen)
- **Cloud Connector BTP ↔ A21** (extern, Sascha Grebenstein): nötig für echten Write-Back; deshalb im
  ersten Inkrement gemockt.
- **8 fachliche Klärungen im Regelwerk** (Samet; z. B. Radsensoren, Hz-VSFA je Ebene, Übertragungs-
  gestänge/Prüferschieber je Antrieb, Lichtpunkte) — die Engine folgt dem Regelwerk wie vorliegend;
  Antworten sind Excel-Änderungen, kein Code.
