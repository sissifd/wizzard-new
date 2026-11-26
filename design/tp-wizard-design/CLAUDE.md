# CLAUDE.md – Frontend-Regeln TP-Wizard (verbindlich)

Diese Regeln gelten für beide React-Apps (`app/instandhalter`, `app/approver`). Sie gehen eigenen Designentscheidungen vor.
Quelle aller Vorgaben: `design/` (dieses Paket). Bei Widerspruch gilt: `06-acceptance-criteria.md` > Screen-Spec (`02`/`03`) > `01-foundations.md` > Prototyp in `reference/`.

## Stack (nicht abweichen)
- React 19 + Vite + TypeScript.
- `@ui5/webcomponents-react` **2.29.x** mit `@ui5/webcomponents`, `-fiori`, `-icons`, `-base` jeweils **~2.29.0** (Versionen vor dem Anlegen mit `npm view` prüfen, dann pinnen).
- Theme **`sap_horizon`** (Morning Horizon), Dichte **Cozy**, Sprache **de**. Fonts `72` über das UI5-Theming (Standard-Font-Loading; nicht deaktivieren, außer CSP verlangt es – dann 72 lokal ausliefern).
- Kein zusätzliches UI-Framework (kein Tailwind, kein MUI, kein eigenes Button-/Tag-Set).

## Komponenten
- Ausschließlich UI5-Web-Components über `@ui5/webcomponents-react`. Eigene Elemente nur für Layout (`div` mit Flex/Grid) und für die Chat-Blasen (siehe `01-foundations.md` § Chat).
- Komponenten- und Slot-Zuordnung exakt wie in `02`/`03` (Spalte „Komponente“). Keine Ersatzkomponenten (z. B. **keine `Table` für die TP-Struktur** – das ist ein `Tree` mit `TreeItemCustom`).
- Icons nur aus `@ui5/webcomponents-icons` (Liste in `01-foundations.md`), immer einzeln importieren.
- Dialoge: `Dialog` mit `open`-Prop und Footer-`Bar design="Footer"`; primäre Aktion zuerst, `Emphasized`; Abbrechen `Transparent`.
- Pro Bereich genau **eine** `Emphasized`-Aktion.
- Status immer als `Tag` mit Design (Farbe) **und** Text; Icon über Standard-State-Icon des Tags.

## Farben, Abstände, Typo
- Farben nur über Theme-Parameter `var(--sap…)`. **Keine Hex-Werte.** Liste erlaubter Parameter in `01-foundations.md`.
- Abstände nur aus der Skala 4 / 6 / 8 / 10 / 12 / 14 / 16 / 24 px. Kartenradius 12 px, innere Kacheln 8 px.
- Schriftgrößen nur: 11, 12, 13, 14, 15, 16, 20, 22, 24 px wie in den Specs angegeben.

## Fachliche Regeln (aus der Backend-Spec – nicht verletzen)
- Das Frontend **rechnet keine TPs aus**. TP-Struktur kommt immer vom Backend (`getTPPreview` / `DerivedTPs` / `submitAnswer.tpPreview`).
- Die nächste Frage kommt immer vom Backend (`getNextQuestion` / `submitAnswer.nextQuestion`). Keine eigene Fragenlogik.
- Die SAP-Schlüsselsystematik wird dem Nutzer nicht abverlangt: Er gibt nur Betriebsstelle, Weichennummer, Grundbauform und Klartext-Antworten ein.
- Werte aus der Fertigmeldung werden nur übernommen, wenn das Backend sie akzeptiert (`uebernehmeDokumentwerte` / `applyDocumentValues`); abgelehnte Vorschläge **mit Grund** anzeigen.
- Schreiben nur über explizite Aktionen (Buttons mit Bestätigungsdialog für Einreichen, Freigeben, Zurückweisen).

## Texte
- Alle sichtbaren Texte aus `05-i18n-de.json` (Schlüssel 1:1 übernehmen). Keine englischen UI-Texte, keine erfundenen Formulierungen.
- Fachbegriffe exakt: „Technischer Platz/TP“, „Betriebsstelle“, „Weichennummer“, „Grundbauform“, „Fertigmeldung“, „Pflicht (A)“, „Optional (O)“, „Vorgabe“.

## Arbeitsweise
- Nach jedem Screen: Abnahmekriterien aus `06-acceptance-criteria.md` selbst prüfen (Playwright-Screenshot bei 1194×834 bzw. 1440×900) und Abweichungen beheben, bevor der nächste Screen beginnt.
- `reference/*.dc.html` ist Prototyp-Code in einem fremden Template-Format. Verhalten und Texte daraus lesen, **nicht** den Code übernehmen.
