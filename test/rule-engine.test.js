'use strict';

const fs = require('node:fs');
const path = require('node:path');

// ---------------------------------------------------------------------------
// Minimal semicolon-CSV parser that handles quoted fields (fields may contain
// semicolons when wrapped in double quotes).
// ---------------------------------------------------------------------------
function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuote = !inQuote;
    } else if (ch === ';' && !inQuote) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseCsv(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const lines = text.trim().split('\n');
  const headers = splitCsvLine(lines[0]);
  return lines.slice(1).filter((l) => l.trim()).map((line) => {
    const values = splitCsvLine(line);
    const row = {};
    headers.forEach((h, i) => {
      row[h] = values[i] ?? '';
    });
    return row;
  });
}

// ---------------------------------------------------------------------------
// Build katalog { eingaben, regeln, forla } from the Regelwerk CSVs.
// Field mapping mirrors katalog.js (Task 3) so the engine receives identical
// structures regardless of whether data comes from CSV or DB.
// ---------------------------------------------------------------------------
const REGELWERK_CSV = path.join(__dirname, '..', 'Regelwerk', 'csv');

function ladeKatalog() {
  const eingabenRows = parseCsv(path.join(REGELWERK_CSV, 'Eingaben.csv'));
  const regelnRows = parseCsv(path.join(REGELWERK_CSV, 'Regeln.csv'));
  const bedingungenRows = parseCsv(path.join(REGELWERK_CSV, 'Bedingungen.csv'));
  const forlaRows = parseCsv(path.join(REGELWERK_CSV, 'ForlaPlaetze.csv'));

  // Eingaben: derive pos from row order (CSV has no pos column)
  const eingaben = eingabenRows.map((r, i) => ({
    ID: r.ID,
    pos: i + 1,
    bereich: r.bereich,
    frage: r.frage,
    typ: r.typ,
    werte: r.werte,
    sichtbarWenn: r.sichtbarWenn,
    formel: r.formel,
    vorgabe: r.vorgabe,
    hauptquelle: r.hauptquelle,
    fuerTpNoetig: r.fuerTpNoetig === 'True' || r.fuerTpNoetig === 'true',
    beleg: r.beleg,
  }));

  // Bedingungen grouped by regel_nr, sorted by pos
  // Note: Regelwerk CSV column is "angabe" (not "angabe_ID" as in the DB)
  const bedByRegel = new Map();
  for (const b of bedingungenRows) {
    const nr = parseInt(b.regel_nr, 10);
    if (!bedByRegel.has(nr)) bedByRegel.set(nr, []);
    bedByRegel.get(nr).push({
      pos: parseInt(b.pos, 10),
      angabe: b.angabe,
      operator: b.operator,
      wert: b.wert,
    });
  }
  for (const arr of bedByRegel.values()) arr.sort((a, b) => (a.pos || 0) - (b.pos || 0));

  // Regeln: eltern '–' (en/em dash) → ''
  const regeln = regelnRows.map((r) => ({
    nr: parseInt(r.nr, 10),
    bereich: r.bereich,
    muster: r.muster,
    eltern: r.eltern === '–' ? '' : r.eltern || '',
    anzahl: r.anzahl,
    start: parseInt(r.start, 10) || 1,
    giltFuer: r.giltFuer,
    beleg: r.beleg,
    hinweis: r.hinweis,
    bedingungen: bedByRegel.get(parseInt(r.nr, 10)) || [],
  }));

  // ForlaPlaetze: Map keyed by muster
  const forla = new Map();
  for (const f of forlaRows) {
    forla.set(f.muster, {
      muster: f.muster,
      positionsnummer: f.positionsnummer,
      bezeichnung: f.bezeichnung,
      klassen: f.klassen,
      planergruppe: f.planergruppe,
    });
  }

  return { eingaben, regeln, forla };
}

// ---------------------------------------------------------------------------
// Golden-Eingaben: pivot fall;angabe;wert into kopf + angaben map.
// _betriebsstelle and _weichennummer go into kopf, not angaben.
// ---------------------------------------------------------------------------
const GOLDEN_DIR = path.join(__dirname, 'golden');

function goldenEingaben(fall) {
  const rows = parseCsv(path.join(GOLDEN_DIR, 'GoldenEingaben.csv'));
  const kopf = { betriebsstelle: '', weichennummer: '', grundbauform: '' };
  const angaben = {};
  for (const r of rows) {
    if (r.fall !== fall) continue;
    if (r.angabe === '_betriebsstelle') {
      kopf.betriebsstelle = r.wert;
      continue;
    }
    if (r.angabe === '_weichennummer') {
      kopf.weichennummer = r.wert;
      continue;
    }
    if (r.angabe === 'grundbauform') kopf.grundbauform = r.wert;
    angaben[r.angabe] = r.wert;
  }
  return { kopf, angaben };
}

function ergebnis(fall) {
  return parseCsv(path.join(GOLDEN_DIR, `ergebnis-${fall}.csv`));
}

// ---------------------------------------------------------------------------
// Katalog built once at module-load time (pure data, deterministic).
// ---------------------------------------------------------------------------
const katalog = ladeKatalog();

const { ableiten } = require('../srv/lib/engine');

// ---------------------------------------------------------------------------
// Golden tests
// ---------------------------------------------------------------------------
test.each([
  ['NI_W2006', 25],
  ['NRB_W806', 110],
])('Golden %s → %i TPs', (fall, anzahl) => {
  const { kopf, angaben } = goldenEingaben(fall);
  const { plaetze } = ableiten(katalog, kopf, angaben);
  const ist = new Set(plaetze.map((p) => p.schluessel));
  const soll = new Set(ergebnis(fall).map((r) => r.TP));
  expect(ist).toEqual(soll);
  expect(plaetze).toHaveLength(anzahl);
});

test('offene Pflicht-Menge → Teil-TPs + Hinweis, kein Absturz', () => {
  const { plaetze, hinweise } = ableiten(
    katalog,
    { betriebsstelle: 'NI', weichennummer: '1', grundbauform: 'EWR' },
    { grundbauform: 'EWR' },
  );
  expect(hinweise.join(' ')).toMatch(/offen|wartet/i);
  expect(plaetze.length).toBeGreaterThan(0);
});
