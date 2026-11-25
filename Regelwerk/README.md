# Regelwerk EWR — Vorlage

**Stand:** 24.11.2026 (abgeglichen mit der Kundenliste „Übersicht TP-Pos._WE.xlsx“, siehe §4) · **Datei:** [`Regelwerk-EWR.xlsx`](Regelwerk-EWR.xlsx) · **Prüfbericht:** [`pruefbericht.md`](pruefbericht.md)

Das ist das fertige Regelwerk für die einfache Weiche rechts (EWR). Es ist vollständig gegen beide Beispielweichen geprüft:

| Beispiel | Soll-TPs | Erzeugt | Treffer | Rest |
|---|---|---|---|---|
| **NRB_W806** (bewegliches Hz) | 106 | 110 | **106** | 4 zu viel: 2 offene Klärungsfragen zum Beispiel, 2 durch die Kundenliste (Übertragungsgestänge und Prüferschieber je Antrieb, siehe §5) |
| **NI_W2006** (starres Hz) | 25 | 25 | **24** | Tippfehler im Beispiel (`HZ-ABABHZ---`) |

Das Regelwerk erzeugt auch die 8 Isolierstöße. Der Spike fand sie noch nicht, weil das Migrationsregelwerk keine Regeln dafür hat.

---

## 1. Was in der Excel-Datei steht

| Blatt | Inhalt | Zeilen |
|---|---|---|
| **Lies mich** | Erklärung, Schreibweise, durchgerechnetes Beispiel | – |
| **Eingabekatalog** | alles, was wir über die Weiche wissen müssen; blau = abgeleitet, wird nie gefragt | 41 Angaben, davon 4 abgeleitet |
| **Regeltabelle** | welche TPs folgen; eine Zeile je TP-Muster; Spalte „Kundenliste (S–V)“ zeigt die Kennzeichnung aus der Kundenliste | 99 Regeln |
| **Forla** | Bezeichnung, Positionsnummer, Klassen, Planergruppe je Muster aus dem Handbuch und der Kundenliste | 348 Muster |
| **Golden-Eingaben** | Angaben der beiden Beispielweichen aus `Beispiele.xlsx` | 2 Testfälle |

## 2. Wie man eine Zeile liest

Ausschnitt aus der Regeltabelle:

| Nr | Muster | Eltern | Bedingung | Anzahl | Beleg |
|---|---|---|---|---|---|
| 20 | `ZUBA-` | *(Weiche)* | | 1 | 00061 |
| 23 | `ZUBA-VE-##` | `ZUBA-` | | `zgv_ve` | 00069–00070 |
| 24 | `ZUBA-VE-##VSLL` | `ZUBA-VE-##` | | 1 | 00072 |
| 26 | `ZUBA-VE-##VSFA` | `ZUBA-VE-##` | `zgv_vsfa EQ Ja` | 1 | 00071 |
| 40 | `ZUBA-WA-##` | `ZUBA-` | | `zgv_wa` | 00074–00093 |
| 41 | `ZUBA-WA-##UEG-` | `ZUBA-WA-##` | `zgv_ueg EQ Ja` | 1 | 00097 |
| 53 | `HZ-ABVE--#` | `HZ-AB` | `hz_beweglich EQ Ja` | `hz_ve` | 00016–00017 |
| 132 | `ZUBA-ZGV-LISO#` | `ZUBA-ZGV-L` | `iso_orte HAS ZUBA-ZGV-L` | 1 | FK Z63 |

**Zeile 26 in Worten:** „Unter **jeder** Verschlussebene (`ZUBA-VE-##`) lege **einen** TP `…VSFA` an, **wenn** die Angabe *Verschlussfachabdeckung* Ja ist. Das steht im Migrationsregelwerk als Regel 00071.“

Die Schreibweise der Spalten:

- **Muster** ist das WE-Suffix des TP. `#` steht für eine Laufnummer; die Anzahl der `#` ist die Zahl der Stellen.
- **Eltern** ist das Muster des übergeordneten TP. Das Muster beginnt immer mit dem Eltern-Muster, und diesen Teil übernimmt der Elternplatz: aus `ZUBA-VE-03` wird `ZUBA-VE-03VSLL`.
- **Bedingung** hat die Form `Angabe Operator Wert`; mehrere Bedingungen werden mit `UND` verbunden.
  - Die Operatoren sind die aus dem Migrationsregelwerk: `EQ NE IN BT GE GT LE LT`.
  - Neu ist `HAS`: „Einbauort ist ausgewählt“.
  - `@angabe` vergleicht mit einer anderen Angabe.
- **Anzahl** ist `1` oder eine Mengen-Angabe. Bei 0 entsteht kein TP.

## 3. Durchgerechnet: NRB_W806

| Schritt | Was passiert | Ergebnis |
|---|---|---|
| 1 Angaben | Aus `Beispiele.xlsx`: `zgv_ve = 8`, `zgv_vsfa = Ja`, `zgv_wa = 2`, `hz_bauart = 2`, `hz_ve = 3`, `hz_wa = 1`, `iso_orte = ZUBA-ZGV-L; …` | 34 Angaben, dazu Betriebsstelle und Weichennummer |
| 2 Vorgaben | Nicht genannte Angaben mit Vorgabe: `zgv_fwip = Nein`, `antrieb_art = elektromechanisch` … | |
| 3 Abgeleitet | `hz_beweglich` = 2 liegt zwischen 1 und 2 → **Ja** · `zgv_ueg` = 8 > 2 → **Ja** · `hz_ueg` = 3 > 1 → **Ja** | 3 Fragen weniger |
| 4 Regeln | Zeile 23: `ZUBA-VE-01` … `ZUBA-VE-08` · Zeile 24/25: je Ebene `VSLL`, `VSLR` (16) · Zeile 26: je Ebene `VSFA` (8) · Zeile 41: `ZUBA-WA-01UEG-` und `ZUBA-WA-02UEG-` (je Antrieb) · Zeile 53: `HZ-ABVE--1` … `3` · Zeile 132ff.: 8 Isolierstöße | 110 TPs |
| 5 Schlüssel | `NRB` → `NRB----`, `806` → `WE----806`, plus Suffix | `NRB----WE----806ZUBA-VE-03` |
| 6 Forla | Bezeichnung, Positionsnummer, Planergruppe | „Verschlussebene N“, 0420, S |

Das vollständige Ergebnis mit Schlüssel, Bezeichnung und erzeugender Regel je TP steht in [`ergebnis-NRB_W806.csv`](ergebnis-NRB_W806.csv) und [`ergebnis-NI_W2006.csv`](ergebnis-NI_W2006.csv).

## 4. Abgleich mit der Kundenliste (24.11.2026)

Die Kundenliste „Übersicht TP-Pos._WE.xlsx“ legt fest, welche Technischen Plätze eine einfache Weiche hat und welche davon gefragt werden.

| Spalte | Bedeutung | Im Regelwerk |
|---|---|---|
| A = X | TP gehört zur einfachen Weiche (EW); nur diese Zeilen zählen | 99 Muster, alle im Regelwerk vorhanden |
| L, M | Positionsnummer und Vorlage des TP | Blatt Forla, Positionsnummer |
| N | Bezeichnung | Blatt Forla, Bezeichnung |
| O, P | Planergruppe, Arbeitsplatz | nicht relevant (Planergruppe bleibt aus der Forla) |
| R | Platzhalter der Struktur, z. B. `+++++++WE+++++++ZUBA-WA-++UEG-` | Muster: `+` wird `#`, `ZUBA-WA-##UEG-` |
| S–V | Matrix: **A** = automatisch anlegen, **O** = optional, wird gefragt; Texte („Wenn ja“, „Wenn Hydraulisch“, „Nur wenn Anzahl Verschlüsse > Anzahl Antriebe“) gelten für die Zeilen darunter | A: Regel ohne Frage; O: Regel mit Bedingung oder Mengen-Angabe aus dem Eingabekatalog |

Geändert nach der Kundenliste:

| Regel | Vorher | Jetzt |
|---|---|---|
| 41–45, 60–63 | Übertragungsgestänge, Prüferschieber und hydraulische Unterplätze nur am ersten Antrieb (`WA-01`) | je Antrieb (`WA-##`), wie der Platzhalter `++` in Spalte R |
| 43, 44, 61, 62 | Anzahl Antriebs- und Umstellzylinder wurde gefragt | automatisch 1 je hydraulischem Antrieb (A); 4 Fragen entfallen |
| 51 | `HZ-ABHZ---` nicht bei Herzstückbauart 4 | immer (A) |
| 65, 66 | Radlenker nur bei Radlenkerbauart 1–4 | immer (A); Angabe `rl_bauart` entfällt |
| 67 | Radsensoren immer gefragt | nur bei beweglichem Herzstück (Block „Wenn Ja“) |
| 90 | Erdung/Vermaschung nur bei elektrifizierter Strecke | immer (A); Angaben `erdung` und `elektrifiziert` entfallen |
| Forla | `WGWA-` 0110, `WGWA-SWAL-` 0140, `ZUBA-ZGV-LISO1` „Zungenvorrichtung links“; GHE, ODH, OUH, SOELH, SPH fehlten | 0100, 0110, „Zungenvorrichtung links Iso“; die fünf Heizungen mit Position und Bezeichnung aus der Kundenliste |

Die Übernahme ist in der Regeltabelle (Spalte „Kundenliste (S–V)“, Spalte Hinweis) und im Blatt Forla (Spalte Hinweis) nachvollziehbar.

## 5. Offene Punkte für Samet

| # | Punkt | Wo |
|---|---|---|
| 1 | **Radsensoren:** Bei NRB_W806 steht im Beispiel „Anzahl 2“, aber nur ein TP `HZ-ABRSA-1`. Gibt es einen TP je Sensor oder einen für alle? | Regel 67, Angabe `rsa` |
| 2 | **Hz-Verschlussfachabdeckung:** Das Beispiel hat sie nur an Ebene 1 und 2, nicht an 3. Ist das ein Fehler im Beispiel, oder muss die Frage je Ebene gestellt werden? | Regel 56, Angabe `hz_vsfa` |
| 3 | **Übertragungsgestänge und Prüferschieber je Antrieb:** Die Kundenliste sieht sie je Antrieb vor (`++`), das Beispiel NRB_W806 hat sie nur am ersten von zwei Antrieben. Gilt die Kundenliste? | Regeln 41, 42 |
| 4 | **Herzstückbauart 0–6:** Was bedeutet jeder Wert? Nur 1–2 gilt als beweglich. `HZ-ABHZ---` entsteht nach der Kundenliste immer. | Angabe `hz_bauart`, Regeln 51, 57 |
| 5 | **Lichtpunkte:** Das Migrationsregelwerk zählt Lichtpunkte über alle Signale, die Vorlage zählt je Signal. Bei mehr als einem Signal ist das zu klären. | Regel 81 |
| 6 | **Heizungen außer elektrisch** (GHE, ODH, OUH, SOELH, SPH): Die Kundenliste führt sie für EW mit Position, Bezeichnung und Planergruppe; die Klassen fehlen noch. | Regeln 92–96, Blatt Forla |
| 7 | **Prellbock und Hemmschuhauswurfvorrichtung** hängen in der Vorlage am Gleisstück. Gibt es sie auch ohne Gleisstück? | Regeln 110–127 |
| 8 | **Handbuch:** 8 Einträge, bei denen die Zeile „TP-Schlüssel“ nicht zur Überschrift passt, z. B. `ZUBA-ZGV-L`. | Blatt Forla, Spalte Hinweis |

Jede Antwort ist eine Änderung an der Excel-Datei. Danach `pruefung.py` laufen lassen.

## 6. Pflege und Übergabe an die CAP-Anwendung

Die Excel-Datei ist die Quelle. `pruefung.py` prüft sie gegen die Beispiele und schreibt die CSV-Dateien für das Datenmodell aus der [Startanleitung §3](../2026-11-23-startanleitung-entwicklung.md#3-datenmodell-der-regeln):

```bash
/opt/anaconda3/bin/python pruefung.py Regelwerk-EWR.xlsx ../../../uc06-ww/Beispiele.xlsx
```

| Datei | Für die Entität |
|---|---|
| `csv/Eingaben.csv` | `Eingaben` |
| `csv/Regeln.csv` | `Regeln` |
| `csv/Bedingungen.csv` | `Bedingungen` (eine Zeile je Teilbedingung) |
| `csv/ForlaPlaetze.csv` | `ForlaPlaetze` |
| `csv/GoldenEingaben.csv` | Testdaten für die Golden Tests |

Das Team benennt die Dateien beim Kopieren nach `db/data/` nach seinem CDS-Namensraum um (`<namespace>-Regeln.csv`).

**`pruefung.py` ist ein Prüfwerkzeug, keine Vorlage für die Engine.** Die Engine in der CAP-Anwendung baut das DB-Team selbst. Mit `pruefung.py` haben beide Seiten dieselbe Erwartung: Liefert die CAP-Engine für die Golden-Eingaben dieselben TPs wie die Ergebnis-CSV, ist sie richtig.

Die Bezeichnungen aus der Forla enthalten Platzhalter wie „Verschlussebene N“. Die Engine ersetzt `N` durch die Laufnummer.
