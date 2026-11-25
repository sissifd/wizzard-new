"""Prüft die Regelwerk-Vorlage gegen die Beispielweichen und schreibt die CSV-Dateien.

Prüfwerkzeug für die Fachseite, kein Produktcode: Es zeigt, was die Regeltabelle
ergibt. Die Engine in der CAP-Anwendung baut das DB-Team selbst.

Aufruf:  python pruefung.py Regelwerk-EWR.xlsx ../../../uc06-ww/Beispiele.xlsx
"""
import csv, re, sys
from pathlib import Path
import openpyxl

REGELWERK, BEISPIELE = Path(sys.argv[1]), Path(sys.argv[2])
OUT = REGELWERK.parent
OPS = {'EQ', 'NE', 'IN', 'BT', 'GE', 'GT', 'LE', 'LT', 'HAS'}


def rows(wb, name):
    ws = wb[name]
    head = [c.value for c in ws[1]]
    return [dict(zip(head, ['' if v is None else str(v).strip() for v in r]))
            for r in ws.iter_rows(min_row=2, values_only=True) if any(r)]


wb = openpyxl.load_workbook(REGELWERK, data_only=True)
EINGABEN = {e['ID']: e for e in rows(wb, 'Eingabekatalog')}
REGELN = rows(wb, 'Regeltabelle')
FORLA = {f['Muster (VORLA)']: f for f in rows(wb, 'Forla')}
GOLDEN = rows(wb, 'Golden-Eingaben')


def bedingungen(text):
    out = []
    for teil in filter(None, (t.strip() for t in text.split(' UND '))):
        angabe, op, *wert = teil.split(' ', 2)
        if op not in OPS:
            raise ValueError(f'Unbekannter Operator {op!r} in „{teil}“')
        out.append((angabe, op, wert[0] if wert else ''))
    return out


def wert_von(angaben, w):
    return angaben.get(w[1:]) if w.startswith('@') else w


def erfuellt(angaben, bed):
    """True/False, oder None wenn eine benötigte Angabe fehlt und keine Teilbedingung falsch ist."""
    fehlt = False
    for angabe, op, w in bed:
        v = angaben.get(angabe)
        w = wert_von(angaben, w)
        if (v in (None, '') and op != 'HAS') or w is None:
            fehlt = True
            continue
        if op == 'HAS':
            ok = w in (v or '').split(';')
        elif op == 'EQ':
            ok = v == w
        elif op == 'NE':
            ok = v != w
        elif op == 'IN':
            ok = v in w.split(';')
        elif op == 'BT':
            lo, hi = w.split(';')
            ok = float(lo) <= float(v) <= float(hi)
        else:
            a, b = float(v), float(w)
            ok = {'GE': a >= b, 'GT': a > b, 'LE': a <= b, 'LT': a < b}[op]
        if not ok:
            return False
    return None if fehlt else True


def ableiten(eingabe):
    angaben = {k: v for k, v in eingabe.items() if v != ''}
    for e in EINGABEN.values():                       # 1 Vorgaben, dann abgeleitete Angaben
        if e['Vorgabe'] and e['ID'] not in angaben and not e['Formel (abgeleitet)']:
            angaben[e['ID']] = e['Vorgabe']
    for e in EINGABEN.values():
        if e['Formel (abgeleitet)']:
            r = erfuellt(angaben, bedingungen(e['Formel (abgeleitet)']))
            angaben[e['ID']] = 'Ja' if r else 'Nein'
    offen = [e['ID'] for e in EINGABEN.values()          # 2 offene Angaben
             if not e['Formel (abgeleitet)'] and e['Für TP nötig'] == 'Ja' and e['Typ'] != 'Einbauorte'
             and e['ID'] not in angaben
             and erfuellt(angaben, bedingungen(e['Sichtbar wenn'])) is not False]
    plaetze, hinweise = {'': '1'}, []                    # 3 Regeln abarbeiten
    for r in REGELN:
        if r['Nr'] == '1':
            continue
        eltern_re = re.compile('^' + re.escape(r['Eltern']).replace('\\#', '#').replace('#', r'\d') + '$')
        eltern = [p for p in plaetze if eltern_re.match(p)]
        if not r['Muster'].startswith(r['Eltern']):
            hinweise.append(f"Regel {r['Nr']}: Muster beginnt nicht mit dem Eltern-Muster")
            continue
        ok = erfuellt(angaben, bedingungen(r['Bedingung']))
        if not eltern:
            if ok and r['Bedingung']:
                hinweise.append(f"Regel {r['Nr']} ({r['Muster']}): Bedingung erfüllt, aber Elternplatz {r['Eltern']} fehlt")
            continue
        if ok is None:
            hinweise.append(f"Regel {r['Nr']} ({r['Muster']}): Bedingung wartet auf eine offene Angabe")
            continue
        if not ok:
            continue
        anzahl = r['Anzahl'] if r['Anzahl'].isdigit() else angaben.get(r['Anzahl'])
        if anzahl in (None, ''):
            hinweise.append(f"Regel {r['Nr']} ({r['Muster']}): Anzahl {r['Anzahl']} ist offen")
            continue
        rest = r['Muster'][len(r['Eltern']):]
        start = int(r['Start'] or 1)
        for p in eltern:
            for i in range(int(anzahl)):
                key = p + re.sub(r'#+', lambda m: str(start + i).rjust(len(m.group(0)), '0'), rest)
                plaetze[key] = r['Nr']
    plaetze.pop('')
    return plaetze, offen, hinweise


def forla_key(muster):
    return re.sub(r'#+', lambda m: '1'.rjust(len(m.group(0)), '0'), muster)


def soll(sheet):
    ws = openpyxl.load_workbook(BEISPIELE, data_only=True, read_only=True)[sheet]
    prefix, out = None, set()
    for r in ws.iter_rows(min_row=2, values_only=True):
        vorla, tp, bez = r[3], r[4], r[5]
        if vorla == 'VORLA--WE------1' and tp:
            prefix = str(tp)
        if not vorla or not str(vorla).startswith('VORLA--WE------1') or vorla == 'VORLA--WE------1':
            continue
        if tp and str(tp).startswith(prefix[:7]):
            out.add(str(tp)[len(prefix):])
        elif bez or (tp and str(tp).startswith('WE')):
            out.add(str(vorla)[16:])
    return prefix, out


def schluessel(bst, nr, suffix):
    return bst.ljust(7, '-') + 'WE' + nr.rjust(7, '-') + suffix


bericht = ['# Prüfbericht Regelwerk EWR', '',
           f'Quelle: `{REGELWERK.name}` · {len(EINGABEN)} Angaben · {len(REGELN)} Regeln · {len(FORLA)} Forla-Einträge', '']

fehler = []
for r in REGELN:
    try:
        bed = bedingungen(r['Bedingung'])
    except ValueError as ex:
        fehler.append(f"Regel {r['Nr']}: {ex}")
        continue
    for angabe, _, w in bed:
        for ref in [angabe] + ([w[1:]] if w.startswith('@') else []):
            if ref not in EINGABEN:
                fehler.append(f"Regel {r['Nr']}: Angabe {ref} fehlt im Eingabekatalog")
    if r['Anzahl'] and not r['Anzahl'].isdigit() and r['Anzahl'] not in EINGABEN:
        fehler.append(f"Regel {r['Nr']}: Anzahl {r['Anzahl']} fehlt im Eingabekatalog")
    if r['Muster'] and forla_key(r['Muster']) not in FORLA:
        fehler.append(f"Regel {r['Nr']}: kein Forla-Eintrag für {forla_key(r['Muster'])}")

bericht += ['## Strukturprüfung', '']
bericht += [f'- {f}' for f in fehler] or ['- keine Fehler']
bericht.append('')

faelle = [k for k in GOLDEN[0] if k not in ('ID', 'Quelle')]
for fall in faelle:
    eingabe = {g['ID']: g[fall] for g in GOLDEN}
    plaetze, offen, hinweise = ableiten(eingabe)
    prefix, soll_set = soll(fall)
    ist = set(plaetze)
    treffer = ist & soll_set
    bericht += [f'## {fall}', '',
                f'| Soll | Ist | Treffer | fehlt | zu viel |', '|---|---|---|---|---|',
                f'| {len(soll_set)} | {len(ist)} | **{len(treffer)}** | {len(soll_set - ist)} | {len(ist - soll_set)} |', '']
    for titel, menge in (('Fehlt (im Beispiel, nicht erzeugt)', soll_set - ist), ('Zu viel (erzeugt, nicht im Beispiel)', ist - soll_set)):
        if menge:
            bericht += [f'**{titel}:**', ''] + [f'- `{k}`' + (f' (Regel {plaetze[k]})' if k in plaetze else '') for k in sorted(menge)] + ['']
    if offen:
        bericht += ['**Offene Angaben:** ' + ', '.join(offen), '']
    if hinweise:
        bericht += ['**Hinweise:**', ''] + [f'- {h}' for h in hinweise] + ['']
    bst, nr = eingabe['_betriebsstelle'], eingabe['_weichennummer']
    with open(OUT / f'ergebnis-{fall}.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(['TP', 'Suffix', 'Bezeichnung', 'Positionsnummer', 'Planergruppe', 'Regel', 'im Beispiel'])
        for k in sorted(plaetze, key=lambda k: (FORLA.get(forla_key(re.sub(r'\d', '#', k)), {}).get('Positionsnummer', ''), k)):
            fo = FORLA.get(forla_key(re.sub(r'\d', '#', k)), {})
            w.writerow([schluessel(bst, nr, k), k, fo.get('Bezeichnung', ''), fo.get('Positionsnummer', ''),
                        fo.get('Planergruppe', ''), plaetze[k], 'Ja' if k in soll_set else 'Nein'])

csv_dir = OUT / 'csv'
csv_dir.mkdir(exist_ok=True)


def schreibe(name, kopf, daten):
    with open(csv_dir / name, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(kopf)
        w.writerows(daten)


schreibe('Eingaben.csv', ['ID', 'bereich', 'frage', 'typ', 'werte', 'sichtbarWenn', 'formel', 'vorgabe', 'hauptquelle', 'fuerTpNoetig', 'beleg'],
         [[e['ID'], e['Bereich'], e['Frage'], e['Typ'], e['Werte'], e['Sichtbar wenn'], e['Formel (abgeleitet)'],
           e['Vorgabe'], e['Hauptquelle'], e['Für TP nötig'] == 'Ja', e['Beleg / Hinweis']] for e in EINGABEN.values()])
schreibe('Regeln.csv', ['nr', 'bereich', 'muster', 'eltern', 'anzahl', 'start', 'giltFuer', 'beleg', 'hinweis'],
         [[r['Nr'], r['Bereich'], r['Muster'], r['Eltern'], r['Anzahl'], r['Start'] or 1, r['Gilt für'], r['Beleg'], r['Hinweis']] for r in REGELN])
schreibe('Bedingungen.csv', ['regel_nr', 'pos', 'angabe', 'operator', 'wert'],
         [[r['Nr'], i, *b] for r in REGELN for i, b in enumerate(bedingungen(r['Bedingung']), 1)])
schreibe('ForlaPlaetze.csv', ['muster', 'positionsnummer', 'bezeichnung', 'klassen', 'planergruppe'],
         [[k, f['Positionsnummer'], f['Bezeichnung'], f['Klassen'], f['Planergruppe']] for k, f in FORLA.items()])
schreibe('GoldenEingaben.csv', ['fall', 'angabe', 'wert'],
         [[fall, g['ID'], g[fall]] for fall in faelle for g in GOLDEN if g[fall] != ''])

(OUT / 'pruefbericht.md').write_text('\n'.join(bericht) + '\n', encoding='utf-8')
print('\n'.join(bericht))
