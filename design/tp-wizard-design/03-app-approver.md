# 03 – App „Approver“ (Desktop)

**Ziel:** Eingereichte Weichenaufnahmen prüfen (mit Chat-Assistent), bei Bedarf gegen die händische Fertigmeldung (PDF) abgleichen oder eine Aufnahme direkt aus der Fertigmeldung anlegen, Angaben korrigieren, freigeben (Write-Back nach S/4HANA) oder zurückweisen.
**Rolle:** `Approver` · **Zielgerät:** Desktop, Referenz 1440 × 900, Seite füllt das Fenster (`height:100vh`, min. 760 px).
**Prototyp:** Artboard „App 2 · Prüfung & Freigabe (Desktop)“, Quelle `reference/Pruefer.dc.html`.

## 1. Layout

```
┌ ShellBar "Weichen prüfen und freigeben" · "TP-Wizard · Approver" ─────────────── 🔔n (TH) ┐
├ FlexibleColumnLayout layout = ThreeColumnsMidExpanded | TwoColumnsMidExpanded ───────────┤
│ Start: Liste          │ Mid: DynamicPage (Detail)                    │ End: Prüfassistent  │
│ Bar Header            │ Title: H3 "Weiche 806 · NRB"  [Freigeben][TP │ Bar Header          │
│ "Weichenaufnahmen (n)"│  hinzufügen][…Zurückweisen, Prüfassistent]   │ Avatar ai + Title   │
│      [⤒ Aus Dokument] │ Subheading: Schlüssel · EWR · eingereicht …  │ [x]                 │
│ List Single           │ Header: 6 Kennzahlen (Grid)                  │ Verlauf (scroll)    │
│  Group "Zu prüfen"    │ MessageStrip (created / rejected)            │                     │
│  ListItemStandard …   │ Reiterleiste: TP-Struktur | Angaben | Fertig-│ Chips (3)           │
│                       │   meldung | Hinweise | Verlauf               │ [Input……][Senden]   │
│                       │ Reiter-Inhalt als Karte                      │                     │
└───────────────────────┴──────────────────────────────────────────────┴─────────────────────┘
```
Spaltenbreiten = FCL-Standard (25/50/25). Prüfassistent ausgeblendet → `TwoColumnsMidExpanded`.

## 2. Startspalte – Liste
| Element | Komponente | Details |
|---|---|---|
| Kopf | `Bar design="Header"`: `Title level="H5"` „Weichenaufnahmen ({n})“; `endContent` `Button design="Transparent" icon="upload"` „Aus Dokument“ (tooltip „Weichenaufnahme aus Fertigmeldung (PDF) anlegen“) | |
| Liste | `List selectionMode="Single"` → `ListItemGroup headerText="Zu prüfen"` → `ListItemStandard icon="machine"` | Titel „Weiche {switchNumber} · {ds100}“, `description` „{rootKey} · {n} TPs“, `additionalText` Status-Text, `additionalTextState` Status-Design (§ 04 Status), `selected` für aktuelle Session |
| Auswahl | Klick → Detail laden, Reiter bleibt; Assistent begrüßt neu (§ 6) | |

## 3. Mittelspalte – `DynamicPage` (`hidePinButton`)
### 3.1 Titel (`DynamicPageTitle`)
- `heading`: `Title level="H3"` „Weiche {nr} · {ds100}“; `snappedHeading` gleich mit H4.
- `subheading`: `Text` „{rootKey} · Grundbauform {basicForm} · eingereicht {Datum, Uhrzeit}“ (bei Dokument-Anlage: „heute (aus Fertigmeldung angelegt)“).
- `actionsBar`: **`Toolbar design="Transparent"`** mit `ToolbarButton`:
  1. „Freigeben“ `design="Emphasized" icon="sys-enter-2"`
  2. „TP hinzufügen“ `icon="add"`
  3. „Zurückweisen“ `design="Transparent" overflowPriority="AlwaysOverflow"`
  4. „Prüfassistent“ `icon="ai" design="Transparent" overflowPriority="AlwaysOverflow"` (ein-/ausblenden)
  1–3 nur bei Status `submitted` oder `editing`.

### 3.2 Kopf (`DynamicPageHeader`) – 6 Kennzahlen (Muster 01 § 4.3)
| Label | Darstellung |
|---|---|
| Status | `Tag` (§ 04 Status) |
| Abgeleitete TPs | „{n}“ 20 px bold + „{a} A · {o} O“ 12 px |
| Pflichtangaben | `Tag Positive` „Vollständig“ / `Tag Negative` „{k} fehlen“ |
| Gesetzte Vorgaben | `Tag Critical` „{k} unbestätigt“ / `Tag Positive` „Alle bestätigt“ |
| Fertigmeldung | `Tag Critical` „Nicht abgeglichen“ · „Abgleich offen“; `Tag Positive` „{k} Werte übernommen“; `Tag None` „Kein Dokument“ |
| Regelwerk-Klärungen | `Tag Critical` „{k} TPs betroffen“ / `Tag Positive` „Keine“ |

### 3.3 Meldungen über den Reitern
- Status `created`: `MessageStrip Positive` „Write-Back abgeschlossen: {n} technische Plätze angelegt, {failed} Fehler.“ (im 1. Inkrement Zusatz „(Mock-Port)“).
- Status `open` nach Reject: `MessageStrip Negative` „Zur Korrektur zurückgegeben: {reviewComment}“.

### 3.4 Reiter
`TabContainer` (Optik Standard) mit 5 `Tab`s; Inhalt jeweils als **Karte** (01 § 4.1) darunter, Abstand 12:
1. „TP-Struktur ({n})“ 2. „Angaben ({k})“ + bei Lücken „ · {m} offen“ 3. „Fertigmeldung“ 4. „Hinweise“ 5. „Verlauf“.
Nach „Aus Dokument“ wird Reiter 1 aktiv.

#### Reiter TP-Struktur
- Kartenkopf: „TP-Struktur“ bold, rechts `Tag Information` „A = automatisch“, `Tag Set2/6` „O = aus Angabe“.
- `Tree`: Wurzel `TreeItem icon="machine" expanded` „{rootKey} · Weiche, Kreuzungsweiche“; darunter je TP ein **`TreeItemCustom`** (alle bis Ebene 1 `expanded`) mit `content`-Slot:
  - Zeile `display:flex; gap 8; padding 4px 8px 4px 0`
  - links (flex:1, min-width 0, Ellipsis): Zeile 1 „{Suffix} · {tpLabel}“ (Ebene 0 bold), Zeile 2 12 px LabelColor „{area} · Pos. {posNr} · PG {planergruppe} · Regel {regel}“
  - rechts: `Tag` „Neu“ (seit letzter Änderung), `Tag` „Klärung {nr}“, `Tag` A/O, `Button icon="hint" design="Transparent"` (tooltip „Erzeugende Regel {nr} erklären“) → Assistent erklärt (§ 6).
- **Keine Tabelle.**

#### Reiter Angaben
`List` gruppiert nach `area` (Reihenfolge Katalog). Ganz oben, falls Pflichtangaben fehlen: Gruppe „Fehlende Pflichtangaben ({m})“ mit Wert „fehlt“, Herkunft-Tag `Negative` „offen“.
Je Angabe `ListItemCustom`, Zeile flex gap 12, padding 8 0:
- links: Fragetext 14 px; darunter 12 px „{questionId}“ + „ · {beleg}“ bzw. „ · vorher: {agentProposal}“
- Wert bold (rechtsbündig, max 200 px, Umbruch), „keine“ bei leer, Einbauorte kommagetrennt
- `Tag` Herkunft (§ 04 Herkunft), bei Approver-Änderung Zusatz „ · geändert“
- `Button icon="edit" design="Transparent"` (nur `submitted`/`editing`) → Dialog „Angabe ändern“ (§ 5.1)

#### Reiter Fertigmeldung
- Ohne Dokument: Erklärtext, `Label` „PDF-Datei“ + `FileUploader accept=".pdf" placeholder="Fertigmeldung als PDF auswählen"`, Datei-Kachel (Icon `pdf-attachment`, Dateiname, Zeile 12 px) mit `Button Emphasized icon="ai"` „Text extrahieren und abgleichen“ → Fortschrittsdialog „Fertigmeldung abgleichen“ (Schritte § 04).
- Mit Dokument: Kopf „Vorschläge des Agenten ({n})“ + `Button Emphasized icon="accept"` „Geprüfte Werte übernehmen ({k})“ (solange nicht übernommen). `List separators="Inner"` mit `ListItemCustom` je Vorschlag: Icon (`sys-enter-2` positiv / `error` negativ), Frage + „({angabe})“, „Bisher **x** → lt. Dokument **y**“, Textstelle kursiv in „…“, Grund/Typ 12 px, rechts `Tag` „Wörtlich gefunden“ (Positive) / „Übernommen“ (Positive) / „Abgelehnt“ (Negative). Darunter `Panel collapsed headerText="Extrahierter Text der Fertigmeldung"` mit Volltext (`pre-line`, 13 px).
- Nach „Übernehmen“: Toast „{k} Werte übernommen · +{d} TPs (jetzt {n})“, neue TPs im Baum mit „Neu“.

#### Reiter Hinweise
`List` mit zwei Gruppen:
- „Gesetzte Vorgaben prüfen ({k})“: `ListItemCustom` – Icon `message-information`, „{Frage}: **{Wert}**“, 12 px „Vorgabe aus dem Regelwerk · {area}“, Buttons „Ändern“ (Transparent) und „Bestätigen“ → Herkunft wird „Manuell“/`human-confirmed`.
- „Offene Regelwerk-Klärungen ({k})“: `ListItemStandard icon="message-warning" wrappingType="Normal"`, Titel „Klärung {nr} · {Suffix}“, `description` Klärungstext, `additionalText` „Regel {nr}“.

#### Reiter Verlauf
`Timeline` mit `TimelineItem icon titleText subtitleText` (z. B. „Eingereicht (submitSession)“ · „Instandhalter · 25.11.2026, 10:40“).

## 4. Endspalte – Prüfassistent
- Kopf `Bar design="Header"`: `Avatar XS icon="ai" Accent10` + `Title H5` „Prüfassistent“, rechts `Button icon="decline"`.
- Verlauf: Nutzer-/Bot-Blasen (01 § 4.4), unter Bot-Blasen Quelle 11 px.
- Chips (`Button`, Default, umbrechend): „Sind alle Pflicht-TPs erfasst?“ · „Welche Werte sind Vorgaben?“ · „Offene Klärungen“.
- Eingabe: `Input` Platzhalter „z. B. Warum gibt es ZUBA-WA-02UEG-?“ + `Button Emphasized icon="paper-plane"`.

## 5. Dialoge
### 5.1 Angabe ändern (520 px)
Label „{area} · {questionId}“, Frage bold, `Text` „Bisher: {wert} ({herkunft}) · Typ {typ}“. Eingabe je Typ: Ja/Nein, Auswahl, Menge 0–5 → Buttons (gewählt `Emphasized`); Zahl/Text/Menge → zusätzlich `Input`; Einbauorte → `CheckBox`-Grid 2 Spalten „{Code} · {Forla-Bezeichnung}“. Backend-Validierungsfehler als `MessageStrip Negative`. Immer `MessageStrip Information` „Die TP-Struktur wird nach dem Ändern aus dem Regelwerk neu abgeleitet.“ Buttons „Übernehmen“ / „Abbrechen“. Danach Toast „Angabe geändert · TP-Struktur unverändert“ bzw. „… · +{d} TPs“ / „… · -{d} TPs“; Session-Status → `editing`.

### 5.2 Optionalen TP hinzufügen (560 px)
Text „TPs entstehen nur aus Angaben. Wähle einen optionalen Platz; die zugehörige Ja/Nein-Angabe wird auf „Ja“ gesetzt und die Struktur neu abgeleitet.“ `List selectionMode="SingleStart"` mit Kandidaten (Regeln mit genau einer Bedingung `JaNein EQ Ja`, aktuell nicht Ja): Titel Forla-Bezeichnung, `description` „{Frage} → Ja · unter {Eltern-Muster}“, `additionalText` „Regel {nr}“. Buttons „Hinzufügen“ / „Abbrechen“.

### 5.3 Zur Korrektur zurückweisen (520 px)
`Label required` „Prüfkommentar (reviewComment)“, `TextArea rows=4` vorbelegt mit „Bitte prüfen: {offene Punkte}.“, `Text` „Der Kommentar erscheint beim Instandhalter unter „Meine Weichen“.“ Buttons „Zurückweisen“ / „Abbrechen“.

### 5.4 Freigeben und nach S/4HANA schreiben? (520 px)
`Text` „{n} technische Plätze unter {rootKey} werden per Bulk angelegt (bulkCreateFunctionalLocations).“ Offene Punkte → `MessageStrip Critical` „Noch offen: {Liste} . Trotzdem freigeben?“ (Liste aus: fehlende Pflichtangaben, unbestätigte Vorgaben, TPs mit Klärung, Fertigmeldung nicht abgeglichen). Buttons „Freigeben“ / „Abbrechen“ → Fortschrittsdialog „Freigabe Weiche …“.

### 5.5 Weichenaufnahme aus Fertigmeldung anlegen (560 px)
Erklärtext; `Label required` „PDF-Datei“ + `FileUploader` (100 %); Datei-Kachel mit gewählter Datei + `Tag Information` „Ausgewählt“; Warnung `MessageStrip Critical`, wenn für die erkannte Weiche schon eine Aufnahme existiert. Buttons „Lesen und anlegen“ (`Emphasized icon="ai"`) / „Abbrechen“ → Fortschrittsdialog „Fertigmeldung verarbeiten“ → neue Session (Status `editing`) wird ausgewählt, Reiter TP-Struktur, Toast „Weiche {nr} angelegt · {n} TPs“, Assistent fasst übernommene/abgelehnte Werte und fehlende Pflichtangaben zusammen.

## 6. Assistent – Antworten (Inhalte kommen vom Backend-Agenten; Struktur verbindlich)
| Auslöser | Antwortinhalt | Quelle-Zeile |
|---|---|---|
| Session gewählt | „{Weiche}: {n} TPs abgeleitet. Alle Pflichtangaben sind beantwortet. / {k} Pflichtangaben fehlen.“ + „{v} Werte stammen aus Vorgaben und sollten bestätigt werden.“ (+ Tipp Fertigmeldung, falls nicht abgeglichen) | „Prüfassistent · vollstaendigkeit() + ableitenTps()“ |
| Regel erklären (Baum) | „{Suffix} · {Bezeichnung}“ / „Regel {nr}: Muster {muster} unter {eltern}, Anzahl {anzahl}“ / „Bedingung: …“ / „Werte: angabe = wert (abgeleitet: formel)“ / „Beleg: …“ / „Hinweis: …“ / „Offene Klärung {nr}: …“ | „Prüfassistent · erklaere() aus Regeltabelle“ |
| „Sind alle Pflicht-TPs erfasst?“ | Vollständigkeit + Anzahl A-TPs bzw. Liste fehlender Fragen | „pruefeVollstaendigkeit()“ |
| „Welche Werte sind Vorgaben?“ | Liste „• Frage = Wert“ | „SessionAnswer.source = agent-default“ |
| „Offene Klärungen“ | „• Suffix (Regel n): Text“ | „Regelwerk/README §5“ |
| Freitext mit TP-Suffix | Erklärung wie oben | |
