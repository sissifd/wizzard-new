# TP-Wizard Weiche – Design-Handoff (UI5 Web Components + React)

**Stand:** 25.11.2026 · **Status:** verbindliche Designvorgabe für die Frontend-Entwicklung
**Referenz-Prototyp (klickbar):** https://claude.ai/artifact/QfvdeGZtKGSDGh8u8nuCit
**Backend-Grundlage:** `tp-wizard-new` (CAP Node, Namespace `tp.wizard`, Spec `docs/superpowers/specs/2026-11-25-tp-wizard-weiche-design.md`)

Dieses Paket beschreibt **zwei Apps**, die exakt so umzusetzen sind:

| App | Rolle | Gerät | Spezifikation |
|---|---|---|---|
| **Instandhalter** – „Weiche aufnehmen“ | `Instandhalter` | Tablet quer (1194 × 834), Touch, Cozy | [`02-app-instandhalter.md`](02-app-instandhalter.md) |
| **Approver** – „Weichen prüfen und freigeben“ | `Approver` | Desktop ≥ 1440 px, Maus, Cozy | [`03-app-approver.md`](03-app-approver.md) |

## Reihenfolge zum Lesen (für Claude Code)

1. [`CLAUDE.md`](CLAUDE.md) – **harte Regeln**. In das App-Repo als `CLAUDE.md` (oder in die bestehende CLAUDE.md) übernehmen.
2. [`01-foundations.md`](01-foundations.md) – Stack, Versionen, Theme, Abstände, Farben, Typografie, Icons, Muster.
3. [`02-app-instandhalter.md`](02-app-instandhalter.md) – Screen-Spezifikation App 1.
4. [`03-app-approver.md`](03-app-approver.md) – Screen-Spezifikation App 2.
5. [`04-data-contract.md`](04-data-contract.md) – welche UI-Stelle welchen Service/Aufruf nutzt, Status- und Herkunfts-Mapping.
6. [`05-i18n-de.json`](05-i18n-de.json) – alle UI-Texte (Deutsch, verbindlich).
7. [`06-acceptance-criteria.md`](06-acceptance-criteria.md) – Abnahme-Checkliste je Screen.
8. [`PROMPT-claude-code.md`](PROMPT-claude-code.md) – fertiger Start-Prompt für Claude Code.
9. [`reference/`](reference/) – Prototyp-Quellen (Verhalten, Layout, Texte nachlesen; **nicht kopieren**, siehe `reference/README.md`).

## Was im Prototyp echt ist

Die TP-Ableitung im Prototyp läuft mit **unverändert kopierten** `srv/lib/engine.js` und `srv/lib/weiche.js` sowie den CSVs aus `db/data/`. Die gezeigten TP-Schlüssel, Bezeichnungen, Positionsnummern, Planergruppen, A/O-Kennzeichen, Fragen, Validierungsmeldungen und Zitatprüfungen sind die des Backends. Golden-Fälle: `NI_W2006` → 25 TPs, `NRB_W806` → 110 TPs.

Im Prototyp **simuliert** (im Produkt über das Backend):
- Chat-Formulierung (LLM-Hülle) – im Prototyp feste Texte.
- Agenten-Vorschläge aus der Fertigmeldung und der Fertigmeldungstext selbst (Beispieltexte).
- ApproveService (`approve`, `reject`, `pruefeVollstaendigkeit`, `listPendingSessions`) und Write-Back-Port – laut Plan Task 6, im Prototyp clientseitig nachgebildet.
- Fortschrittsdialoge („Schritte“) – Taktung 900 ms; im Produkt an echte Request-Zustände koppeln.

## Abgrenzung

- Nur Grundbauform **EWR** hat ein Regelwerk; EWL zeigt den Engine-Hinweis und keine TPs.
- Kein Fiori Elements. Kein eigenes Design-System neben dem UI5-Theme.
- PDF-Upload/`applyDocumentValues` ist laut Plan zweites Inkrement – die UI ist trotzdem vollständig zu bauen (hinter Feature-Flag `FEATURE_FERTIGMELDUNG`).
