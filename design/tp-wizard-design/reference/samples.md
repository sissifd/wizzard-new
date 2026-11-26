# Beispieldaten (Prototyp)

Alle Texte sind **Beispiele** für Entwicklung und Abnahme; die Werte stammen aus den Golden-Eingaben (`Regelwerk/csv/GoldenEingaben.csv`).

## Fertigmeldung NRB 806 (Abgleich einer eingereichten Weiche)

```text
Fertigmeldung Weiche 806 – Betriebsstelle NRB
Grundbauform: EWR (einfache Weiche rechts), Radius 7000 m, Stellwerksbauform SELSL60N.
Zungenvorrichtung: Anzahl Verschlussebenen 8, Verschlussfachabdeckung vorhanden. Zungenprüfkontakte: 7 mit Fachabdeckung. Zungenrollvorrichtungspaare: 11.
Herzstück: beweglich, Herzstückbauart 2, Verschlussebenen 3 mit Verschlussfachabdeckung, Herzstückrollvorrichtungspaare: 3. Radsensoren Auffahrortung: 2.
Antriebe: Zungenvorrichtung 2 elektromechanische Antriebe, Herzstück 1 Antrieb. Abschließbarer Prüferschieber: vorhanden.
Weichensignal: 1 Wn-Signal, Lichtpunkte je Weichensignal: 1.
Weichenüberwachung: vorhanden. Weichenheizung: EEH.
Isolierstöße an Zungenvorrichtung links und rechts, Zwischenschiene links und rechts (Bs-Rl und Zg-Hz), Radlenker links und rechts.
```

Agent-Vorschläge (Eingabe für `uebernehmeDokumentwerte`):

| angabe | wert | textstelle | Ergebnis |
|---|---|---|---|
| zgv_prss | Ja | Abschließbarer Prüferschieber: vorhanden | übernommen |
| wsig_lp | 1 | Lichtpunkte je Weichensignal: 1 | übernommen |
| iso_orte | ZUBA-ZGV-L;ZUBA-ZGV-R;ZSBA-BSRLL;ZSBA-ZGHZL;ZSBA-BSRLR;ZSBA-ZGHZR;HZ-ABRLL--;HZ-ABRLR-- | Isolierstöße an Zungenvorrichtung links und rechts, Zwischenschiene links und rechts (Bs-Rl und Zg-Hz), Radlenker links und rechts | übernommen |
| rsa | 1 | ein Radsensor je Radlenker | abgelehnt (Textstelle nicht wörtlich) |

## Fertigmeldung NI 2007 („Aus Dokument“ anlegen)

```text
Fertigmeldung Weiche 2007 – Betriebsstelle NI
Grundbauform: EWR (einfache Weiche rechts), Radius: 190 m.
Stellwerksbauform: SETEDBRU.
Anzahl Verschlussebenen Zungenvorrichtung: 1.
Verschlussfachabdeckung: nein.
Zungenprüfkontakte: 0.
Zungenrollvorrichtungspaare: 3.
Herzstückbauart: 0 (starr).
Antriebsart: elektromechanisch.
Antriebe Zungenvorrichtung: 1.
Abschließbarer Prüferschieber: nicht vorhanden.
Weichensignale: 1 Wn-Signal.
Weichenheizung: elektrisch.
Bemerkung: Weichenüberwachung nicht dokumentiert.
```

| angabe | wert | textstelle | Ergebnis |
|---|---|---|---|
| radius | 190 | Radius: 190 m | übernommen |
| stw_bauform | SETEDBRU | Stellwerksbauform: SETEDBRU | übernommen |
| zgv_ve | 1 | Anzahl Verschlussebenen Zungenvorrichtung: 1 | übernommen |
| zgv_vsfa | Nein | Verschlussfachabdeckung: nein | übernommen |
| zgv_zp | 0 | Zungenprüfkontakte: 0 | übernommen |
| zgv_zr | 3 | Zungenrollvorrichtungspaare: 3 | übernommen |
| hz_bauart | 0 | Herzstückbauart: 0 (starr) | übernommen |
| antrieb_art | elektromechanisch | Antriebsart: elektromechanisch | übernommen |
| zgv_wa | 1 | Antriebe Zungenvorrichtung: 1 | übernommen |
| zgv_prss | Nein | Abschließbarer Prüferschieber: nicht vorhanden | übernommen |
| wsig | 1 | Weichensignale: 1 Wn-Signal | übernommen |
| heizung | elektrisch | Weichenheizung: elektrisch | abgelehnt: "elektrisch" ist ungültig für heizung: erlaubt keine, EEH, GHE, ODH, OUH, SOELH, SPH |

Ergebnis: 11 Werte übernommen, 24 TPs, offene Pflichtangaben `wue`, `heizung`.

## Regelwerk-Klärungen (README §5) je TP

| TP-Suffix | Regel | Klärung | Text |
|---|---|---|---|
| HZ-ABRSA-2 | 67 | 1 | Radsensoren: Beispiel NRB_W806 hat „Anzahl 2“, aber nur einen TP HZ-ABRSA-1. Ein TP je Sensor oder einer für alle? |
| HZ-ABVE--3VSFA | 56 | 2 | Hz-Verschlussfachabdeckung: im Beispiel nur an Ebene 1 und 2, nicht an 3. Fehler im Beispiel oder Frage je Ebene? |
| ZUBA-WA-02UEG- | 41 | 3 | Übertragungsgestänge je Antrieb: Kundenliste sieht es je Antrieb vor, Beispiel nur am ersten. Gilt die Kundenliste? |
| ZUBA-WA-02PRSS | 42 | 3 | Prüferschieber je Antrieb: Kundenliste sieht ihn je Antrieb vor, Beispiel nur am ersten. Gilt die Kundenliste? |
