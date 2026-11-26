# reference/ – Prototyp-Quellen

| Datei | Inhalt |
|---|---|
| `Main.dc.html` | Prototyp App Instandhalter (Artboard „App 1“) |
| `Pruefer.dc.html` | Prototyp App Approver (Artboard „App 2“) |
| `samples.md` | Beispiel-Fertigmeldungen, Agent-Vorschläge, erwartete Ergebnisse, Klärungs-Zuordnung |
| `demo-sessions.json` | Demo-Sessions (Antworten mit `source`/`herkunft`) für Seeds, Tests, Storybook |

**Wie lesen:** Die `.dc.html`-Dateien sind im Template-Format des Claude-Design-Canvas geschrieben (`<x-dc>`, `<sc-if>`, `<sc-for>`, `{{ … }}`, `class Component extends DCLogic`). Sie laufen nur im Canvas (Link im Haupt-README). Nutze sie, um Markup-Struktur, Inline-Styles (Abstände, Theme-Parameter), Texte und Interaktionslogik nachzuvollziehen.

**Nicht übernehmen:**
- das Template-Format und die `class Component`-Logik (in React neu schreiben),
- die `<script src="/_blob/…">`-Einbindungen (UI5-Bundle, Fonts, `tpw-engine.js`),
- `window.TPW` – das ist die Backend-Engine im Browser, nur für den Prototyp. Im Produkt kommen TPs, Fragen, Validierung, Vollständigkeit und Zitatprüfung **ausschließlich** vom Backend (`04-data-contract.md`),
- die Behelfe aus `01-foundations.md` § 7.
