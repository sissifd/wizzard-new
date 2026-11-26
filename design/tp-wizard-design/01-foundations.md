# 01 – Foundations

## 1. Stack & Setup

```bash
npm i react@19 react-dom@19 \
  @ui5/webcomponents-react@~2.29.0 \
  @ui5/webcomponents@~2.29.0 @ui5/webcomponents-fiori@~2.29.0 \
  @ui5/webcomponents-icons@~2.29.0 @ui5/webcomponents-base@~2.29.0
```

`main.tsx` (beide Apps):

```tsx
import '@ui5/webcomponents-react/dist/Assets.js';          // Themes + i18n (de) + CLDR
import { setTheme } from '@ui5/webcomponents-base/dist/config/Theme.js';
import { setLanguage } from '@ui5/webcomponents-base/dist/config/Language.js';
import { ThemeProvider } from '@ui5/webcomponents-react';
setTheme('sap_horizon');
await setLanguage('de');
// <ThemeProvider><App/></ThemeProvider>
```

- Body: `margin:0; background: var(--sapBackgroundColor); font-family: var(--sapFontFamily); color: var(--sapTextColor);`
- Dichte: Cozy (Standard; **nicht** `ui5-content-density-compact` setzen).

## 2. Theme-Parameter (einzige erlaubte Farben)

| Zweck | Parameter |
|---|---|
| App-Hintergrund | `--sapBackgroundColor` |
| Karten (Chat, Baum, Reiter-Inhalt) | Hintergrund `--sapGroup_ContentBackground`, Rand `1px solid --sapGroup_TitleBorderColor` |
| Innere Kacheln, Bot-Blasen, Formular-Kachel | Hintergrund `--sapList_Background`, Rand `1px solid --sapList_BorderColor` |
| Trennlinien in Karten | `1px solid --sapList_BorderColor` |
| Sekundärtext, Metazeilen, KPI-Labels | `--sapContent_LabelColor` |
| Fett (Titel, Werte, Suffixe) | `font-family: --sapFontBoldFamily` |
| Nutzer-Blase | Hintergrund `--sapButton_Emphasized_Background`, Text `--sapButton_Emphasized_TextColor` |
| Fehler-Blase | `--sapErrorBackground` / Rand `--sapErrorBorderColor` |
| Abschluss-Blase | `--sapSuccessBackground` / Rand `--sapSuccessBorderColor` |
| KPI „offene Pflichtangaben“ | `> 0` → `--sapCriticalTextColor`, `0` → `--sapPositiveTextColor`, keine Session → `--sapContent_LabelColor` |
| Reiter-Unterstrich aktiv | `--sapSelectedColor` (3 px, Radius 3 px oben) |
| Reiterleiste Hintergrund | `--sapObjectHeader_Background` |
| Status-Icons in Fortschrittsdialog | erledigt `--sapPositiveElementColor`, wartend `--sapContent_NonInteractiveIconColor` |
| Vorschlag OK / abgelehnt (Icon) | `--sapPositiveElementColor` / `--sapNegativeElementColor` |
| Info-Icon Hinweise | `--sapInformativeElementColor` |
| Schatten Seitenpanel | `--sapContent_Shadow3` |

## 3. Abstände, Radien, Typo

- Abstandsskala: **4, 6, 8, 10, 12, 14, 16, 24 px**.
- Seitenrand Instandhalter-Inhalt: 16 px; Spaltenabstand 16 px.
- Karte: Radius **12 px**, Innenabstand 14–16 px (Kopfzeilen 10 px vertikal).
- Innere Kachel / Datei-Kachel: Radius **8 px**, Innenabstand 8 px × 12 px (Datei: 10 × 12).
- Chat-Blasen: Radius `14px 14px 14px 4px` (Bot) bzw. `14px 14px 4px 14px` (Nutzer); Innenabstand 8 × 14 px; Approver-Assistent 12 px Radien, 8 × 12 px.
- Schrift: Basis 14 px; Metazeilen 12 px; Fragen 15 px; Kartentitel 16 px bold; KPI-Werte 24 px bold (Instandhalter) / 20 px bold (Approver-Kopf); Chat-Bestätigungen („+3 TPs …“) 13 px in LabelColor ohne Blase.
- Zeilenhöhen: Blasen 1.4–1.45.

## 4. Wiederkehrende Muster

### 4.1 Karte
`div` mit Hintergrund/Rand aus § 2, Radius 12, `overflow:hidden`. Kopfzeile: Titel 16 px bold (oder 14 px bold), darunter 12–13 px LabelColor; Trennlinie unten.

### 4.2 KPI-Kachel (Instandhalter)
Grid `repeat(4, minmax(0,1fr))`, Abstand 12. Kachel = innere Kachel (§ 3) mit `Label` oben (UI5 `Label`) und Wert darunter 24 px bold, linksbündig. Vor Anlage einer Session Wert „–“.

### 4.3 Kopf-Kennzahl (Approver, `DynamicPageHeader`)
Grid `repeat(auto-fill, minmax(150px, 1fr))`, Abstand 16 × 24, `align-items:start`. Je Kennzahl: `Label` + darunter `Tag` (Abstand 6) bzw. Zahl 20 px bold mit Zusatz 12 px LabelColor in derselben Zeile.

### 4.4 Chat
- Verlauf scrollt, neue Nachricht → automatisch nach unten scrollen.
- Bot-Nachricht: Blase links, max. 90 % Breite, `white-space: pre-line`.
- Nutzer-Nachricht: Blase rechts, max. 80 %.
- Bestätigung nach Antwort (`kind: ack`): ohne Blase, 13 px LabelColor, z. B. „+3 TPs: ZUBA-VE-01, …“ (max. 4 Suffixe, dann „…“) oder „Notiert.“.
- Fehler (`kind: error`) und Abschluss (`kind: done`): Blase mit Error- bzw. Success-Farben.
- Kennzeichnung KI: `Avatar size="XS" icon="ai" colorScheme="Accent10"` im Chat-Kopf; Quelle unter Assistenten-Antworten (Approver) 11 px LabelColor, z. B. „Prüfassistent · erklaere() aus Regeltabelle“.

### 4.5 Fortschrittsdialog (Agent/Backend-Schritte)
`Dialog` mit Titel; Liste von Schritten, je Zeile (min. 28 px): Status-Icon links (`sys-enter-2` erledigt / `BusyIndicator size="S" active` laufend / `pending` wartend), daneben Schritttext 14 px und Technik-Zeile 12 px LabelColor. Footer-Button „Schließen“ erst nach Abschluss. Im Produkt Schritte an echte Request-Phasen koppeln.

### 4.6 Bestätigungsdialoge
Breite 460–560 px. Text 14 px, optional `MessageStrip` (Information / Critical) mit `hideCloseButton`. Footer `Bar design="Footer"`: `[Primär Emphasized] [Abbrechen Transparent]` im `endContent`.

### 4.7 Toast
`Toast placement="BottomCenter"`, Dauer 3–3,5 s, nach jeder schreibenden Aktion.

### 4.8 Status-Tags
Siehe `04-data-contract.md` § Status. Kennzeichen A/O: A → `Tag design="Information"`, O → `Tag design="Set2" colorScheme="6"`, beide `hideStateIcon`. „Neu“ → `Tag design="Positive" hideStateIcon`. „Klärung n“ → `Tag design="Critical"`.

## 5. Icons (`@ui5/webcomponents-icons/dist/…`)
`accept, add, ai, decline, edit, employee, error, feedback, hint, inbox, lead, machine, message-information, message-warning, microphone, org-chart, paper-plane, pdf-attachment, pending, sys-enter-2, upload, wrench` (+ `camera` optional).

Verwendung: Weiche/Wurzel `machine`; TP-Ebene 0 `org-chart`; Ebene ≥ 1 `wrench`; Regel erklären `hint`; Dokument `pdf-attachment`; Upload `upload`; Einreichen `paper-plane`; Freigeben `sys-enter-2`; TP hinzufügen/Weiche anlegen `add`.

## 6. Shell
`ShellBar` mit `primaryTitle` (App-Titel), `secondaryTitle` („TP-Wizard · Instandhalter“ / „TP-Wizard · Approver“), `showNotifications`, `notificationsCount`, `profile`-Slot `Avatar` (Initialen, Instandhalter `Accent6`, Approver `Accent3`). Kein Logo (Platzhalter erst nach Branding-Freigabe).

## 7. Prototyp-Behelfe, die im Produkt NICHT übernommen werden
| Prototyp | Produkt |
|---|---|
| Reiterleiste aus `Button`s + Unterstrich-`div` (Approver) | `TabContainer` mit `Tab`s (`collapsed` = Inhalt außerhalb rendern **oder** Tab-Inhalt als Kinder), `onTabSelect` → State. Optik: Standard-TabContainer. |
| Dialoge werden per Bedingung ein-/ausgehängt | `Dialog open={state}` + `onClose` |
| `disabled` über zwei Varianten des Buttons | `disabled`-Prop |
| Fortschritt über Timer | echte Request-Zustände |
| Engine im Browser (`tpw-engine.js`) | **verboten** – Backend-Aufrufe laut `04-data-contract.md` |
