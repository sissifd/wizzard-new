# Datenbank-Dokumentation

## Übersicht

Das Datenmodell teilt sich in zwei Bereiche:

| Bereich | Tabellen | Quelle |
|---|---|---|
| **Regelwerk** (statisch) | `Eingaben`, `Regeln`, `Bedingungen`, `ForlaPlaetze` | CSV-Dateien in `db/data/` — automatisch beim Start geladen |
| **Transaktional** (dynamisch) | `WizardSession`, `SessionAnswer`, `DerivedTP` | Zur Laufzeit durch die App angelegt |

---

## Statisches Regelwerk

Die CSV-Dateien werden beim ersten Start automatisch von CDS in die Datenbank geladen.  
**Nie manuell bearbeiten** — Änderungen am Regelwerk gehen in die CSV-Quelldateien.

### `Eingaben` → `db/data/tp.wizard-Eingaben.csv` (41 Zeilen)

Fragen-Katalog: jede Angabe, die über eine Weiche bekannt sein muss.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `ID` | String(30) | Stabiler technischer Schlüssel, z.B. `zgv_ve` |
| `pos` | Integer | Reihenfolge im Dialog |
| `bereich` | String(40) | Fachliche Gruppierung, z.B. `Zungenvorrichtung` |
| `frage` | String(200) | Fragetext im Dialog |
| `typ` | Enum | `Menge` · `Zahl` · `Text` · `JaNein` · `Auswahl` · `Einbauorte` |
| `werte` | String(500) | Erlaubte Werte (`;`-getrennt) für Auswahl/Einbauorte |
| `sichtbarWenn` | String(200) | Sichtbarkeitsbedingung (z.B. `zgv_ve GE 1`) |
| `formel` | String(200) | Abgeleiteter Wert — wird nie gefragt |
| `vorgabe` | String(100) | Standardwert aus dem Regelwerk |
| `hauptquelle` | String | `Dokument` · `Vorgabe` · `Stammdaten` · `Regel` · `Mensch` |
| `fuerTpNoetig` | Boolean | `true` = relevant für TP-Ableitung (Vollständigkeitsprüfung) |
| `beleg` | String(300) | FK-Nummer / Migrationsregel |
| `erlaeuterung` | String | Optionaler Hinweis für den Nutzer |

**Bereiche im Katalog:**
`Grunddaten` · `Zungenvorrichtung` · `Herzstück` · `Radlenker` · `Antrieb` · `Weichensignal` · `Weichensteuerung` · `Weichenüberwachung` · `Gleisstücke` · `Prellbock` · `Hemmschuhauswurfvorrichtung` · `Isolierstöße` · `Weichenheizung`

---

### `Regeln` → `db/data/tp.wizard-Regeln.csv` (99 Zeilen)

Ableitungsregeln: eine Zeile je TP-Muster.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `nr` | Integer | Regelnummer (Primärschlüssel, nicht fortlaufend) |
| `bereich` | String(40) | Fachliche Gruppe des erzeugten TPs |
| `muster` | String(20) | TP-Suffix-Muster (`#` = Laufnummernstelle) |
| `eltern` | String(20) | Muster des Eltern-TPs; leer = Wurzelebene |
| `anzahl` | String(30) | Literal-Zahl **oder** Eingaben-ID (z.B. `zgv_ve`) |
| `start` | Integer | Start-Laufnummer |
| `giltFuer` | String(20) | Grundbauform(en), für die diese Regel gilt (`EWR`) |
| `beleg` | String(30) | FK-Referenz / Migrationsregel |
| `hinweis` | String(200) | Fachlicher Hinweis |
| `klaerung` | String | Erklärung für den Approver-Prüfassistenten |

---

### `Bedingungen` → `db/data/tp.wizard-Bedingungen.csv` (63 Zeilen)

Bedingungen zu Regeln — mehrere UND-verknüpfte Teilbedingungen je Regel.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `regel_nr` | Integer | FK → `Regeln.nr` |
| `pos` | Integer | Position innerhalb der Regel (1-basiert) |
| `angabe_ID` | String | FK → `Eingaben.ID` |
| `operator` | Enum | `EQ` · `NE` · `IN` · `BT` · `GE` · `GT` · `LE` · `LT` · `HAS` |
| `wert` | String(500) | Vergleichswert; `@id` = Verweis auf anderen Eingaben-Wert |

---

### `ForlaPlaetze` → `db/data/tp.wizard-ForlaPlaetze.csv` (348 Zeilen)

Vorlage (Bezeichnung, Positionsnummer, Klassen, Planergruppe) je TP-Muster.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `muster` | String(20) | Erstinstanz-Muster (Laufnummern als `01`/`1`) |
| `positionsnummer` | String(4) | 4-stellige Positionsnummer für Sortierung/Anzeige |
| `bezeichnung` | String(80) | Klartextbezeichnung (`N` = Platzhalter für Laufnummer) |
| `klassen` | String(300) | SAP-Klassenkennzeichen |
| `planergruppe` | String(5) | Planergruppe |

---

## Transaktionale Entitäten

Diese Tabellen werden zur Laufzeit durch die App befüllt.  
Beim ersten Start mit `cds watch` werden sie aus den Seed-CSV-Dateien in `db/data/` geladen (falls vorhanden).

### `WizardSession`

Eine Weichenaufnahme vom Anlegen bis zur SAP-Erstellung.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `sessionId` | UUID (PK) | Automatisch generierte Session-ID |
| `ds100` | String(10) | Betriebsstelle, z.B. `NI` |
| `switchNumber` | String(10) | Weichennummer, z.B. `2006` |
| `basicForm` | String(20) | Grundbauform (`EWR` oder `EWL`) |
| `status` | String(20) | Lebenszyklus (siehe unten) |
| `fertigmeldung` | LargeString | Volltext der Fertigmeldung (optional) |
| `answersJson` | String(4000) | JSON-Snapshot aller Antworten (Kompatibilitätsfeld) |
| `derivedTPCount` | Integer | Anzahl abgeleiteter TPs |
| `createdBy` | String(100) | SAP-User-ID des Instandhalters |
| `createdAt` | DateTime | Anlagezeitpunkt |
| `submittedAt` | DateTime | Einreichzeitpunkt |
| `approvedAt` | DateTime | Freigabezeitpunkt |
| `reviewComment` | String(500) | Kommentar beim Zurückweisen |
| `creationResult` | String(500) | JSON-Zusammenfassung aus SAP nach Freigabe |

**Status-Lebenszyklus:**
```
new → interview → submitted → (editing ↔) → approved → created
                                                       ↘ failed
```

| Status | Bedeutung |
|---|---|
| `new` | Session angelegt, Wizard noch nicht gestartet |
| `interview` | Wizard läuft, Fragen werden beantwortet |
| `submitted` | Eingereicht, wartet auf Approver |
| `editing` | Zurückgewiesen, Instandhalter korrigiert |
| `approved` | Freigegeben, SAP-Schreibzugriff läuft |
| `created` | TPs erfolgreich in S/4HANA angelegt |
| `failed` | Fehler bei SAP-Schreibzugriff |

---

### `SessionAnswer`

Einzelne Antworten einer Session — eine Zeile je beantworteter Frage.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `session_sessionId` | UUID (FK) | → `WizardSession.sessionId` |
| `questionId` | String(80) | → `Eingaben.ID` |
| `questionText` | String(200) | Fragetext (denormalisiert für Anzeige) |
| `area` | String(40) | Bereich (denormalisiert) |
| `answer` | String(500) | Antwort-Wert |
| `source` | String(30) | `human-confirmed` · `agent-default` · `agent-proposed` · `thomas-edited` |
| `herkunft` | Enum | `Dokument` · `Bestand` · `Vorgabe` · `Stammdaten` · `Regel` · `Manuell` |
| `beleg` | String(500) | Wörtliche Textstelle (bei `herkunft=Dokument`) |
| `agentProposal` | String(500) | Ursprünglicher Agent-Vorschlag vor manueller Korrektur |

---

### `DerivedTP`

Abgeleitete TP-Struktur — Snapshot, bei jeder Antwort neu berechnet.

| Spalte | Typ | Beschreibung |
|---|---|---|
| `session_sessionId` | UUID (FK) | → `WizardSession.sessionId` |
| `tpKey` | String(40) | Vollständiger SAP TP-Schlüssel (eindeutig je Session) |
| `posNr` | String(10) | Positionsnummer (Sortierung/Anzeige) |
| `tpLabel` | String(80) | Bezeichnung (Laufnummer bereits eingesetzt) |
| `area` | String(40) | Bereich |
| `level` | Integer | Ableitungsebene: `0` = Wurzel, `1`, `2`, … |
| `parentTpKey` | String(40) | `tpKey` des Eltern-TPs; leer bei Wurzel |
| `isAutomatic` | Boolean | `true` = regelwerkautomatisch, kein Dialog nötig |
| `planergruppe` | String(5) | Planergruppe aus `ForlaPlaetze` |
| `klassen` | String(300) | SAP-Klassenkennzeichen |
| `regel` | Integer | Regelnummer, die diesen TP erzeugt hat |
| `muster` | String(20) | Zugrundeliegendes Regel-Muster |

---

## Beispieldaten (Demo-Seed)

Die Dateien `db/data/tp.wizard-WizardSession.csv` und `db/data/tp.wizard-SessionAnswer.csv` liefern zwei Demo-Sessions, die beim ersten Start automatisch geladen werden:

| Session | Betriebsstelle | Weiche | Status | Beschreibung |
|---|---|---|---|---|
| `demo-session-ni-2006` | NI | 2006 | `submitted` | Vollständig ausgefüllt, wartet auf Freigabe |
| `demo-session-nrb-806` | NRB | 806 | `editing` | Zurückgewiesen, muss nachgebessert werden |

> **Hinweis:** Die Seed-Daten werden nur geladen, wenn die Tabellen leer sind (erster Start nach frischer Datenbank). Nach dem ersten Start gelten die Daten aus der laufenden Datenbank.

### Demo-Daten zurücksetzen

```bash
# db.sqlite löschen → beim nächsten cds watch werden alle CSVs neu eingelesen
rm db.sqlite
npx cds watch
```

---

## Golden Test Cases

Die Regelwerk-Engine ist validiert für:

| Betriebsstelle | Weiche | Bauform | Erwartete TPs |
|---|---|---|---|
| `NI` | `2006` | `EWR` | 25 TPs |
| `NRB` | `806` | `EWR` | 110 TPs |

> `EWL` hat kein Regelwerk — die Engine gibt einen Hinweis und leitet keine TPs ab.
