# 04 – Datenvertrag UI ↔ Backend

Grundlage: `srv/wizard-service.cds` (vorhanden), Plan-Tasks 5/6 (`WizardAgentService`, `ApproveService`, geplant), `srv/lib/weiche.js`.
Spalte „Stand“: ✅ vorhanden · 🟡 geplant laut Plan · 🔴 **fehlt – für dieses UI nötig, mit Backend abstimmen**.

## 1. Datenformen

**Frage** (`getNextQuestion`, `submitAnswer.nextQuestion`, JSON-String; `null` = keine Frage mehr):
```json
{ "id": "zgv_ve", "area": "Zungenvorrichtung", "areaName": "Zungenvorrichtung",
  "text": "Wie viele Verschlussebenen hat die Zungenvorrichtung?",
  "answerType": "Menge", "options": [], "required": true, "isAutomatic": false }
```
`answerType` ∈ `Menge | Zahl | Text | JaNein | Auswahl | Einbauorte`. Die **Vorgabe** steht nicht in der Frage → aus `Eingaben.vorgabe` (OData `Eingaben`) lesen.

**TP** (`getTPPreview`, `submitAnswer.tpPreview`, Entity `DerivedTPs`):
```json
{ "tpKey": "NI-----WE---2006ZUBA-VE-01", "posNr": "0420", "tpLabel": "Verschlussebene 1",
  "area": "Zungenvorrichtung", "level": 1, "parentTpKey": "NI-----WE---2006ZUBA-",
  "isAutomatic": true, "planergruppe": "S", "klassen": "…", "regel": 23, "muster": "ZUBA-VE-##" }
```
- `parentTpKey = null` → Ebene 0 direkt unter der Wurzel. Wurzelschlüssel = `ds100` auf 7 mit `-` + `WE` + Nummer rechtsbündig auf 7 mit `-` (z. B. `NRB----WE----806`); Wurzel-Bezeichnung „Weiche, Kreuzungsweiche“.
- Suffix für die Anzeige = `tpKey.substring(16)`.
- A/O: `isAutomatic` true → „A“, false → „O“.

**Antwort** (`SessionAnswers`): `questionId, questionText, area, answer, source, herkunft, beleg, agentProposal`.

## 2. Aufrufe je UI-Aktion

### Instandhalter (`/wizard`, `@requires Instandhalter`)
| UI | Aufruf | Stand |
|---|---|---|
| „Weiche anlegen“ | `createSession(ds100, switchNumber, basicForm)` → danach `getTPPreview`, `getNextQuestion`, `getOpenFields` | ✅ |
| Antwort senden | `submitAnswer(sessionId, questionId, answer, source='human-confirmed')` → `nextQuestion`, `tpPreview`; danach `getOpenFields` | ✅ |
| Vorgabe-Button gewählt | `submitAnswer(…, source='agent-default')` wenn der gewählte Wert = Vorgabe und der Nutzer ihn nicht aktiv geändert hat; sonst `human-confirmed` | ✅ |
| Validierungsfehler | Fehlermeldung des Backends anzeigen (Texte aus `pruefeWert`) | 🔴 `submitAnswer` validiert heute nicht – `pruefeWert`/`normalisiereWert` dort aufrufen und 400 mit Text liefern |
| KPI „Offene Pflichtangaben“ | `getOpenFields(sessionId)` | ✅ |
| Vorgabe-Hinweis | `Eingaben(ID)` → `vorgabe` | ✅ |
| Einbauort-Labels | `ForlaPlaetze(muster=<Option>)` → `bezeichnung` | ✅ |
| „Einreichen“ | `submitSession(sessionId)` | ✅ |
| Chat-Formulierung | `WizardAgentService` (A2A, `/a2a/wizard-agent`), Tools `weicheAnlegen`, `naechsteFrage`, `angabeBeantworten`, `vorschau`, `einreichen` | 🟡 Task 5 |
| „Meine Weichen“ | Sessions des Nutzers inkl. `status`, `reviewComment`, `derivedTPCount`, `submittedAt` | 🔴 `Sessions` hat keinen Nutzerbezug (`createdBy` fehlt) |
| „Angabe korrigieren“ nach Reject | Session zurück in `open` und erneutes `submitAnswer` | 🔴 `submitAnswer` arbeitet nur auf In-Memory-Sessions (`SESSION_STORE`), nicht auf DB-Sessions |

### Approver (`ApproveService`, `@requires Approver`)
| UI | Aufruf | Stand |
|---|---|---|
| Liste | `listPendingSessions()` (Status `submitted`, `editing`) | 🟡 Task 6 |
| Detail | `Sessions(sessionId)` + `DerivedTPs` + `SessionAnswers` | 🟡 |
| Kennzahl Pflichtangaben, Chip „Pflicht-TPs?“ | `pruefeVollstaendigkeit(sessionId) → {vollstaendig, fehlendePflicht:[{id,frage,bereich}]}` | 🟡 (Rückgabe um `frage`, `bereich` erweitern 🔴) |
| Angabe ändern / Vorgabe bestätigen / TP hinzufügen | Aktion zum Setzen einer Antwort auf einer DB-Session (setzt `source='thomas-edited'` bzw. `human-confirmed`, `agentProposal`=alter Wert, Status → `editing`, leitet `DerivedTP` neu ab) | 🔴 z. B. `updateAnswer(sessionId, questionId, answer, source)` |
| Kandidaten „TP hinzufügen“ | Regeln mit genau einer Bedingung `<JaNein-Angabe> EQ Ja`, deren Angabe ≠ Ja | 🔴 z. B. `optionaleTPs(sessionId)` oder clientseitig aus `Regeln`+`Bedingungen` (read-only OData) |
| Regel erklären | Regel + Bedingungen + aktuelle Werte + Formeln + Beleg + Hinweis | 🔴 z. B. `erklaereTP(sessionId, tpKey)`; Daten liegen in `Regeln`/`Bedingungen`/`Eingaben` |
| Regelwerk-Klärungen | Zuordnung TP-Suffix → Klärung (heute nur im README §5) | 🔴 Klärungen als Katalogdaten pflegen (z. B. Spalte `klaerung` in `Regeln`) |
| Fertigmeldung abgleichen | `uploadFertigmeldung(sessionId, pdf)` → Text; Agent-Vorschläge; `applyDocumentValues(sessionId, werte[])` → `{uebernommen, abgelehnt[{angabe,grund}]}` | 🟡 2. Inkrement |
| Aus Dokument anlegen | PDF → Text → Kopf erkennen → `createSession(ds100, switchNumber, basicForm, fertigmeldung)` → `applyDocumentValues` → Status `editing` | 🔴 Approver darf heute `createSession` nicht (`@requires Instandhalter`) |
| Zurückweisen | `reject(sessionId, reviewComment)` | 🟡 |
| Freigeben | `approve(sessionId)` → `validiere` → `bulkCreateFunctionalLocations` → `status='created'`, `creationResult` | 🟡 |
| Verlauf | Ereignisse je Session | 🔴 kein Audit-Log im Modell (Minimal: Zeitstempel `createdAt/submittedAt/approvedAt` anzeigen) |

## 3. Status (`WizardSession.status`)
| Wert | Text (UI) | `Tag design` |
|---|---|---|
| `open` (neu) | In Erfassung | Information |
| `open` (nach Reject, `reviewComment` gesetzt) | Zur Korrektur zurück | Negative |
| `submitted` | Eingereicht | Information |
| `editing` | In Bearbeitung | Critical |
| `approved` | Freigegeben | Positive |
| `created` | In S/4HANA angelegt | Positive |
| `failed` | Fehler beim Anlegen | Negative |
Instandhalter zusätzlich: ohne Session „Entwurf“ (None); `open` ohne nächste Frage „Bereit zum Einreichen“ (Positive). Instandhalter-Liste zeigt `submitted`/`editing` als „In Prüfung“ (Information), Reject als „Korrektur nötig“ (Negative).

## 4. Herkunft (Angaben)
| Anzeige | Bedingung | `Tag design` |
|---|---|---|
| Vorgabe | `source = agent-default` | Information |
| Dokument | `herkunft = Dokument` (mit `beleg` „Textstelle: „…““) | Positive |
| Manuell | `human-confirmed`, `human-corrected` | None |
| Manuell · geändert | `source = thomas-edited` | None |
| Bestand / Stammdaten / Regel | `herkunft` entsprechend | Set1 |
| offen | Pflichtangabe ohne Antwort | Negative |

## 5. Fortschritts-Schritte (Texte verbindlich, Technikzeile 12 px)
**Fertigmeldung abgleichen:** PDF-Text extrahieren (pdf-parse · digital, kein OCR) → Werte mit Textstelle vorschlagen (Agent · {angabe, wert, textstelle}) → Wörtliche Zitatprüfung und Typprüfung (uebernehmeDokumentwerte()) → Mit den Angaben der Session vergleichen (SessionAnswer).
**Fertigmeldung verarbeiten (Aus Dokument):** PDF-Text extrahieren → Weichenkopf erkennen: {ds100} · Weiche {nr} · {basicForm} → Session anlegen (createSession(…)) → Werte mit Textstelle vorschlagen ({n}) → Zitat- und Typprüfung → TP-Struktur ableiten (ableitenTps()).
**Freigabe:** TP-Struktur validieren (validiere(tps)) → Status prüfen (submitted | editing) → TPs per Bulk anlegen ({n}) (bulkCreateFunctionalLocations · Mock-Port) → Status setzen: created.

## 6. Referenzdaten für Tests/Abnahme
| Fall | Erwartung |
|---|---|
| NI / 2006 / EWR, nur Anlage | 16 TPs, erste Frage `radius` |
| NI_W2006 Golden-Antworten | 25 TPs (24 A, 1 O), 0 offene Pflichtangaben |
| NRB_W806 Golden-Antworten | 110 TPs |
| NRB 806 mit `zgv_prss=Nein`, `wsig_lp=0` (Vorgabe), `iso_orte` leer | 99 TPs; nach Übernahme der drei Fertigmeldungswerte 110 TPs; Vorschlag `rsa` wird abgelehnt („Textstelle … steht nicht in der Fertigmeldung“) |
| Dokument NI 2007 (Beispiel in `reference/samples.md`) | 11 übernommen, `heizung = elektrisch` abgelehnt („"elektrisch" ist ungültig für heizung: erlaubt keine, EEH, GHE, ODH, OUH, SOELH, SPH“), 24 TPs, offen: `wue`, `heizung` |
| Klärungen (NRB 806) | `HZ-ABRSA-2` (R67, Klärung 1), `HZ-ABVE--3VSFA` (R56, Klärung 2), `ZUBA-WA-02UEG-` (R41, Klärung 3), `ZUBA-WA-02PRSS` (R42, Klärung 3) |
