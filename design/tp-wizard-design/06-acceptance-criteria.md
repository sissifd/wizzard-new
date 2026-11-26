# 06 – Abnahmekriterien

Prüfen per Playwright bei **1194 × 834** (Instandhalter) und **1440 × 900** (Approver), Theme `sap_horizon`, Sprache de. Jeder Punkt muss erfüllt sein.

## Allgemein
- [ ] Nur `@ui5/webcomponents-react`-Komponenten aus den Specs; keine Hex-Farben im Code (`grep -E "#[0-9a-fA-F]{3,6}" src` liefert nur Tests/Kommentare).
- [ ] Alle Texte aus `05-i18n-de.json`; keine englischen Texte sichtbar (Ausnahme: technische Schlüssel/IDs).
- [ ] Je Bereich höchstens eine `Emphasized`-Aktion.
- [ ] Jeder Status = `Tag` mit Text und Design laut `04-data-contract.md` § 3.
- [ ] Icon-Buttons haben `accessibleName` und `tooltip`.
- [ ] Keine TP-Berechnung im Frontend (Code-Suche nach `ableiten`, `engine`, `forlaMuster` ohne Treffer in `app/`).

## Instandhalter
- [ ] Startzustand: Kopf „Neue Weiche“ + Tag „Entwurf“ (neutral), Einreichen disabled, KPIs zeigen „–“, rechts IllustratedMessage, links Begrüßung + Formular.
- [ ] Formular: Betriebsstelle und Weichennummer nebeneinander, Grundbauform volle Breite, Felder überlappen nicht, Labels einzeilig.
- [ ] NI / 2006 / EWR anlegen → 16 TPs im Baum, Tag „In Erfassung“, erste Frage „Welchen Radius hat die Weiche?“ mit Tags „Grunddaten“ + „Stammdatum“.
- [ ] Ja/Nein-, Auswahl- und Mengenfragen haben Buttons; Vorgabe-Button ist Emphasized.
- [ ] Einbauorte: Checkbox-Grid mit Forla-Bezeichnungen, „Keine“, „Auswahl übernehmen (n)“ zählt mit.
- [ ] Ungültige Eingabe (z. B. „abc“ bei Radius) → Fehler-Blase mit Backend-Text, Frage bleibt.
- [ ] Antwort `zgv_ve = 1` → ack-Zeile „+3 TPs: ZUBA-VE-01, ZUBA-VE-01VSLL, ZUBA-VE-01VSLR“ und diese Knoten im Baum mit „Neu · A“.
- [ ] Baum: Wurzel „NI-----WE---2006 · Weiche, Kreuzungsweiche“, Ebene 0 mit `org-chart`-Icon, darunter `wrench`; A/O rechts.
- [ ] KPIs als 4 gleich breite Kacheln, Werte linksbündig unter Label, „Offene Pflichtangaben“ orange > 0, grün = 0.
- [ ] Golden-Durchlauf NI_W2006 → 25 TPs, 24 A / 1 O, 0 offen, Tag „Bereit zum Einreichen“, Einreichen aktiv.
- [ ] Einreichen-Dialog mit Vorgaben-Hinweis; danach Toast, Tag „Eingereicht“, Eintrag in „Meine Weichen“.
- [ ] EWL anlegen → MessageStrip Critical mit Backend-Hinweis, 0 TPs.

## Approver
- [ ] FCL 3-spaltig; Prüfassistent über Toolbar-Overflow und `decline`-Button ein-/ausblendbar (dann 2-spaltig).
- [ ] Titel-Aktionen überlagern den Titel nie (Toolbar mit Overflow); „Zurückweisen“ und „Prüfassistent“ immer im Overflow.
- [ ] Kopf: 6 Kennzahlen im Raster, gleichmäßige Abstände, Tags linksbündig unter den Labels.
- [ ] Reiter wechseln per Klick zwischen allen 5 Bereichen; jeder Inhalt in einer Karte mit 12 px Radius.
- [ ] TP-Struktur als Baum (`TreeItemCustom`), **keine Tabelle**; Zeile mit Suffix · Bezeichnung, Metazeile, Tags, Hint-Button; Hint → Erklärung im Assistenten mit Regelnummer, Bedingung, Werten, Beleg.
- [ ] NRB 806: 99 TPs, Kennzahlen „18 unbestätigt“, „Nicht abgeglichen“, Klärungen markiert (`HZ-ABRSA-2`, `HZ-ABVE--3VSFA`, `ZUBA-WA-02UEG-`).
- [ ] Fertigmeldung NRB 806 abgleichen → 3 „Wörtlich gefunden“, 1 „Abgelehnt“ mit Grund; „Geprüfte Werte übernehmen (3)“ → 110 TPs, 11 neue mit „Neu“, Toast mit Delta; Klärung 3 zusätzlich an `ZUBA-WA-02PRSS`.
- [ ] Angaben gruppiert nach Bereich; Ändern-Dialog typgerecht; Validierungsfehler als MessageStrip; nach Änderung Status „In Bearbeitung“.
- [ ] Hinweise: „Bestätigen“ entfernt die Vorgabe aus der Liste und senkt die Kennzahl.
- [ ] TP hinzufügen: Liste der optionalen Plätze (z. B. „Federwippe“ → `zgv_fwip`); Hinzufügen erzeugt TP mit „Neu“.
- [ ] Aus Dokument: Dialog → Fortschritt (6 Schritte) → Weiche 2007 · NI in Liste, Status „In Bearbeitung“, Reiter TP-Struktur aktiv, 24 TPs, Reiter „Angaben (11) · 2 offen“ mit Gruppe „Fehlende Pflichtangaben (2)“ oben.
- [ ] Zurückweisen mit vorbelegtem Kommentar → Status „Zur Korrektur zurück“, MessageStrip Negative mit Kommentar, Aktionen ausgeblendet.
- [ ] Freigeben mit Warnliste → Fortschritt (4 Schritte) → Status „In S/4HANA angelegt“, MessageStrip Positive, Aktionen ausgeblendet.
