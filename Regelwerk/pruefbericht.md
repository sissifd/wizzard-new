# Prüfbericht Regelwerk EWR

Quelle: `Regelwerk-EWR.xlsx` · 41 Angaben · 99 Regeln · 348 Forla-Einträge

## Strukturprüfung

- keine Fehler

## NI_W2006

| Soll | Ist | Treffer | fehlt | zu viel |
|---|---|---|---|---|
| 25 | 25 | **24** | 1 | 1 |

**Fehlt (im Beispiel, nicht erzeugt):**

- `HZ-ABABHZ---`

**Zu viel (erzeugt, nicht im Beispiel):**

- `HZ-ABHZ---` (Regel 51)

## NRB_W806

| Soll | Ist | Treffer | fehlt | zu viel |
|---|---|---|---|---|
| 106 | 110 | **106** | 0 | 4 |

**Zu viel (erzeugt, nicht im Beispiel):**

- `HZ-ABRSA-2` (Regel 67)
- `HZ-ABVE--3VSFA` (Regel 56)
- `ZUBA-WA-02PRSS` (Regel 42)
- `ZUBA-WA-02UEG-` (Regel 41)

