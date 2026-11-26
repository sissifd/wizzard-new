# 02 – App „Instandhalter“ (Tablet)

**Ziel:** Eine Weiche im geführten Chat anlegen. Pflicht-TPs entstehen automatisch, gefragt wird nur, was das Regelwerk braucht. Rechts wächst die TP-Struktur live mit.
**Rolle:** `Instandhalter` · **Zielgerät:** Tablet quer 1194 × 834 (Referenz), Touch, Cozy. Ab 1024 px Breite zweispaltig; darunter Chat oben, Struktur unten (gestapelt).
**Prototyp:** Artboard „App 1 · Instandhalter (Tablet)“, Quelle `reference/Main.dc.html`.

## 1. Layout

```
┌ ShellBar ─ "Weiche aufnehmen" · "TP-Wizard · Instandhalter" ───────────── 🔔1  (KM) ┐
├ Bar design=Subheader ──────────────────────────────────────────────────────────────┤
│ [Title H4 "Weiche 2006 · NI"] [Tag Status]          [Meine Weichen] [Einreichen ▶] │
├────────────────────────────────────────────────────────────────────────────────────┤
│ padding 16, gap 16                                                                 │
│ ┌ Chat-Karte 480px fix ─────────────┐ ┌ Struktur-Spalte flex:1 ──────────────────┐ │
│ │ Kopf: Avatar(ai) "TP-Wizard"       │ │ Karte "Technische Plätze"                │ │
│ │       Untertitel        [Demo]*    │ │  Schlüssel · Grundbauform (13px)          │ │
│ ├────────────────────────────────────┤ │  ┌Kachel┐┌Kachel┐┌Kachel┐┌Kachel┐        │ │
│ │ Verlauf (scroll)                   │ │  │TPs   ││A     ││O     ││offen │        │ │
│ │  Bot / Nutzer / ack / Fehler       │ │  └──────┘└──────┘└──────┘└──────┘        │ │
│ │  Start-Formular (nur Phase start)  │ │ [MessageStrip Critical – nur EWL]        │ │
│ │  aktuelle Frage (Fragekarte)       │ │ Karte Baum (flex:1, scroll)              │ │
│ ├────────────────────────────────────┤ │  Tree: Wurzel → Ebene 0 → 1 → 2           │ │
│ │ Antwort-Leiste (Chips/Checkboxen)  │ │  oder IllustratedMessage (leer)          │ │
│ │ [🎤] [Input ……………] [Senden]        │ └──────────────────────────────────────────┘ │
│ └────────────────────────────────────┘                                              │
└────────────────────────────────────────────────────────────────────────────────────┘
* „Demo“ nur mit Feature-Flag `FEATURE_DEMO_GOLDEN` (Entwicklung/Abnahme)
```

## 2. Komponenten (React, `@ui5/webcomponents-react`)

| Bereich | Komponente / Props | Inhalt |
|---|---|---|
| Shell | `ShellBar primaryTitle secondaryTitle showNotifications notificationsCount` + `Avatar slot="profile" initials colorScheme="Accent6"` | `app.title`, `app.subtitle` |
| Kopfleiste | `Bar design="Subheader"`; `startContent`: `Title level="H4"` + `Tag`; `endContent`: `Button icon="inbox"` „Meine Weichen“, `Button design="Emphasized" icon="paper-plane"` „Einreichen“ (`disabled` bis einreichbar) | Titel „Weiche {switchNumber} · {ds100}“ bzw. „Neue Weiche“ |
| Chat-Karte | `section` (Karte, 480 px) | |
| Chat-Kopf | `Avatar size="XS" icon="ai" colorScheme="Accent10"`, Titel 14 px bold, Untertitel 12 px; rechts `Button design="Transparent" icon="lead"` „Demo“ (Flag) | |
| Start-Formular | Innere Kachel; Grid 2 Spalten, Abstand 12: `Label required showColon` + `Input` (100 % breit) für Betriebsstelle (Platzhalter „DS100, z. B. NI“) und Weichennummer; `Label` + `Select` (100 %, volle Zeile) Grundbauform mit `Option` „EWR – einfache Weiche rechts“ (selected), „EWL – einfache Weiche links (noch kein Regelwerk)“; rechts unten `Button design="Emphasized" icon="add"` „Weiche anlegen“ | |
| Fragekarte | Bot-Blase mit: Zeile `Tag design="Set2" colorScheme="7" hideStateIcon` = Bereich, `Tag design="Information"` „für TPs nötig“ (wenn `required`) **oder** `Tag` „Stammdatum“ (wenn nicht); Fragetext 15 px; optional 12 px LabelColor „Vorgabe aus dem Regelwerk: {vorgabe}“ | aus `nextQuestion` |
| Antwort-Leiste | über dem Eingabefeld, Rand oben; je Typ siehe § 4 | |
| Eingabe | `Button icon="microphone" design="Transparent"` (ohne Funktion im 1. Inkrement, `tooltip` „Spracheingabe“), `Input` flex:1, `Button design="Emphasized" icon="paper-plane"` (aria „Senden“); Enter sendet | Platzhalter je Phase § 5 |
| KPI-Karte | Karte, Titel „Technische Plätze“ 16 px bold + Schlüsselzeile; Grid mit 4 KPI-Kacheln | § 6 |
| Baum-Karte | Karte flex:1, `overflow-y:auto`; `Tree accessibleName="TP-Struktur"`; Wurzel `TreeItem icon="machine" expanded text="{rootKey} · Weiche, Kreuzungsweiche"`; Ebene 0 `TreeItem icon="org-chart" expanded`; Ebene ≥1 `TreeItem icon="wrench"` (Ebene 1 expanded) | § 7 |
| Leer-Zustand | `IllustratedMessage name="SimpleEmptyList" titleText subtitleText` | vor Anlage |
| Meine Weichen | Seitenpanel rechts (absolut, top = Shell-Höhe, Breite 520, Schatten `--sapContent_Shadow3`): `Bar design="Header"` mit `Title H4` „Meine Weichen (n)“ + `Button icon="decline"`; `List` mit `ListItemGroup` „Rückmeldung vom Approver“, „Eingereicht“; Rückmeldungs-Detail unten (MessageStrip Negative + Buttons) | § 8 |
| Einreichen-Dialog | `Dialog headerText="Weiche einreichen?"` 460 px | § 9 |
| Toast | `Toast placement="BottomCenter"` | |

## 3. Phasen & Zustände

| Phase | Bedingung | Kopf-Tag | Einreichen | Rechts |
|---|---|---|---|---|
| `new` | keine Session | „Entwurf“ (`None`) | disabled | KPIs „–“, IllustratedMessage |
| `open` (Interview) | Session, `nextQuestion != null` | „In Erfassung“ (`Information`) | disabled | Baum live |
| `open` (fertig) | `nextQuestion == null` | „Bereit zum Einreichen“ (`Positive`) | **enabled**, wenn offene Pflichtangaben = 0 und TPs > 0 | Baum |
| `submitted` | nach `submitSession` | „Eingereicht“ (`Information`) | disabled | Baum (read-only), Eintrag in „Meine Weichen“ |

Begrüßung (erste Bot-Nachricht, sofort): „Hallo! Ich lege mit dir eine Weiche als TP-Struktur an. Welche Betriebsstelle, Weichennummer und Grundbauform?“

## 4. Antwort-Leiste je `answerType`

| Typ | Darstellung | Senden |
|---|---|---|
| `JaNein` | Buttons „Ja“, „Nein“ | Klick sendet sofort |
| `Auswahl` | ein Button je `options[]` | Klick sendet |
| `Menge` | Buttons „0“–„5“; größere Werte über das Eingabefeld | Klick / Eingabe |
| `Zahl`, `Text` | keine Buttons; Platzhalter Eingabefeld „Wert eingeben“ | Eingabe |
| `Einbauorte` | Grid 2 Spalten (max. 150 px hoch, scroll) mit `CheckBox` je Option; Label = Forla-Bezeichnung des Orts (Fallback: Code); darunter Buttons „Keine“ und `Emphasized` „Auswahl übernehmen (n)“ | Buttons |

- Ist für die Frage eine **Vorgabe** definiert, ist genau dieser Button `Emphasized`, alle anderen `Default`.
- Nach dem Senden: Nutzer-Blase mit dem (normalisierten) Wert, Komma-getrennt bei Einbauorten, „Keine“ bei leer.
- Ungültiger Wert (Backend-Validierung, z. B. „"x" ist ungültig für radius: erwartet eine Zahl“) → Fehler-Blase mit genau dieser Meldung; Frage bleibt stehen.
- Gültiger Wert → `ack`-Zeile mit neu entstandenen TPs (Diff alter/neuer `tpPreview`, Suffix = `tpKey` ab Zeichen 17) oder „Notiert.“.
- Wenn `nextQuestion == null`: Abschluss-Blase „Alle Angaben sind erfasst: {n} technische Plätze. Prüf die Struktur rechts und reiche die Weiche ein.“

## 5. Platzhalter Eingabefeld
- Phase new: „z. B. „NI, Weiche 2006, EWR““ (Freitext wird im 1. Inkrement nicht geparst → Bot: „Bitte nutze oben das Formular – Betriebsstelle, Weichennummer und Grundbauform.“)
- Frage Zahl/Text: „Wert eingeben“, sonst „Antwort tippen oder oben wählen“; fertig: „Frage an den Wizard“.

## 6. KPIs (rechts oben)
| Kachel | Wert |
|---|---|
| TPs gesamt | Anzahl `tpPreview` |
| Pflicht (A) | Anzahl `isAutomatic = true` |
| Optional (O) | Anzahl `isAutomatic = false` |
| Offene Pflichtangaben | Länge `getOpenFields` (Farbe § 01-2) |
Schlüsselzeile: „{rootKey} · {basicForm}“, `rootKey` = Wurzelschlüssel (z. B. `NI-----WE---2006`); vor Anlage „Noch keine Weiche angelegt“.
Bei Grundbauform ≠ EWR: `MessageStrip design="Critical" hideCloseButton` mit dem Backend-Hinweis „Für Grundbauform "EWL" liegt noch kein Regelwerk vor — es werden keine TPs abgeleitet.“

## 7. Baum
- Struktur aus `parentTpKey` (null = direkt unter Wurzel), Reihenfolge wie vom Backend geliefert (Tiefensuche nach Positionsnummer).
- `text` = „{Suffix} · {tpLabel}“ (z. B. „ZUBA-VE-01 · Verschlussebene 1“).
- `additionalText` = „A“ bzw. „O“; seit der letzten Antwort neu: „Neu · A“ / „Neu · O“.
- `additionalTextState`: neu → `Positive`, sonst A → `None`, O → `Information`.
- Alle Knoten bis Ebene 1 aufgeklappt.

## 8. Meine Weichen (Panel)
- Gruppe „Rückmeldung vom Approver“: `ListItemStandard icon="feedback" type="Navigation"`, Titel „Weiche {nr} · {ds100}“, `description` „{rootKey} · zurückgewiesen {Datum}“, `additionalText` „Korrektur nötig“ (`Negative`). Klick → Detailbereich unten: Kopf `Icon employee` + „Prüfkommentar (reviewComment)“, `MessageStrip Negative` mit `reviewComment`, Buttons „Schließen“ (Transparent), „Angabe korrigieren“ (Emphasized, `icon="edit"`) → öffnet die Session im Chat (2. Inkrement: Korrekturmodus).
- Gruppe „Eingereicht“: `icon="pending"`, `description` „{rootKey} · {n} TPs · {Datum}“, `additionalText` „In Prüfung“ (`Information`).
- Datenquelle: Sessions des Nutzers (siehe `04-data-contract.md`).

## 9. Einreichen
Dialog „Weiche einreichen?“: „{rootKey} mit {n} technischen Plätzen geht an den Approver.“; falls Vorgaben übernommen: `MessageStrip Information` „{k} Angaben stammen aus Vorgaben des Regelwerks. Der Approver sieht sie als „prüfen“.“; `Text` „Nach S/4HANA wird erst nach der Freigabe geschrieben.“ Buttons „Einreichen“ / „Abbrechen“. Danach Toast „Eingereicht · {n} TPs“, Phase `submitted`.

## 10. Golden-Abnahme (mit Flag `FEATURE_DEMO_GOLDEN`)
Formular NI / 2006 / EWR → „Weiche anlegen“: 16 TPs, Bot: „Weiche NI-----WE---2006 ist angelegt. Aus dem Regelwerk sind 16 Pflicht-TPs automatisch entstanden. Jetzt frage ich nur noch, was für die übrigen Plätze nötig ist.“ Erste Frage: „Welchen Radius hat die Weiche?“ (Grunddaten, Stammdatum). „Demo“ spielt die Golden-Antworten ein → **25 TPs**, offene Pflichtangaben 0, Einreichen aktiv.
