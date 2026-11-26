# Start-Prompt für Claude Code (in VS Code einfügen)

Voraussetzung: Dieses Paket liegt im Repo unter `design/` (z. B. `tp-wizard-new/design/`), und `design/CLAUDE.md` ist in die Projekt-`CLAUDE.md` übernommen oder von dort verlinkt.

---

```
Baue die beiden Frontend-Apps des TP-Wizards exakt nach dem Design-Paket in design/.

Lies zuerst vollständig: design/README.md, design/CLAUDE.md, design/01-foundations.md,
design/02-app-instandhalter.md, design/03-app-approver.md, design/04-data-contract.md,
design/05-i18n-de.json, design/06-acceptance-criteria.md, design/reference/README.md.

Vorgehen:
1. Lege app/instandhalter und app/approver als React 19 + Vite + TypeScript an,
   mit @ui5/webcomponents-react ~2.29 (Versionen vorher per `npm view` prüfen und pinnen),
   Theme sap_horizon, Sprache de, Texte aus design/05-i18n-de.json.
2. Baue gemeinsame Bausteine (Karte, KPI-Kachel, Chat-Blasen, Fortschrittsdialog,
   Status-/Herkunfts-Tags) nach design/01-foundations.md §4 in einem geteilten Paket.
3. Setze App Instandhalter Screen für Screen nach design/02 um, angebunden an den
   vorhandenen WizardService (/wizard). Fehlende Backend-Funktionen aus
   design/04-data-contract.md (🔴) NICHT selbst im Frontend nachbauen: lege sie als
   klar markierte Mock-Adapter hinter einem Interface an und liste sie mir am Ende auf.
4. Setze App Approver nach design/03 um; ApproveService (🟡/🔴) ebenfalls über
   Mock-Adapter mit den Beispieldaten aus design/reference/demo-sessions.json und samples.md.
5. Prüfe nach jedem Screen die Punkte aus design/06-acceptance-criteria.md mit
   Playwright-Screenshots (1194×834 bzw. 1440×900) und behebe Abweichungen.
6. Weiche nicht vom Design ab. Wenn etwas unklar oder technisch nicht umsetzbar ist,
   frag mich, statt eine eigene Lösung zu erfinden.

Ändere nichts an srv/, db/ oder Regelwerk/, außer ich bitte darum.
```
