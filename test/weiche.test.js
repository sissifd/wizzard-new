'use strict';

const cds = require('@sap/cds');
const { expect } = cds.test(__dirname + '/..');

const { ladeKatalog, resetKatalog } = require('../srv/lib/katalog');
const {
  naechsteFrage,
  pruefeWert,
  ableitenTps,
  uebernehmeDokumentwerte,
} = require('../srv/lib/weiche');

beforeEach(() => resetKatalog());

// ---------------------------------------------------------------------------
// naechsteFrage
// ---------------------------------------------------------------------------

test('naechsteFrage liefert erste offene Angabe für leere EWR-Session', async () => {
  const kat = await ladeKatalog();
  const session = { basicForm: 'EWR', answers: [] };
  const frage = naechsteFrage(kat, session);
  // grundbauform is pre-excluded; next visible non-formula entry is radius (pos=2)
  expect(frage).to.be.an('object');
  expect(frage.id).to.equal('radius');
  expect(frage.answerType).to.equal('Zahl');
});

// ---------------------------------------------------------------------------
// pruefeWert — pure function, no DB needed
// ---------------------------------------------------------------------------

test('pruefeWert lehnt Text für Menge ab', () => {
  const fehler = pruefeWert({ typ: 'Menge', ID: 'zgv_ve' }, 'acht');
  expect(fehler).to.be.a('string').and.to.match(/ganze Zahl/);
});

// ---------------------------------------------------------------------------
// ableitenTps — Nicht-EWR guard
// ---------------------------------------------------------------------------

test('Nicht-EWR → keine TPs, Hinweis enthält "kein Regelwerk"', async () => {
  const kat = await ladeKatalog();
  const session = { basicForm: 'EWL', answers: [] };
  const { tps, hinweise } = ableitenTps(kat, session);
  expect(tps).to.have.length(0);
  expect(hinweise.some((h) => /kein Regelwerk/i.test(h))).to.equal(true);
});

// ---------------------------------------------------------------------------
// uebernehmeDokumentwerte — verbatim textstelle check
// ---------------------------------------------------------------------------

test('Dokumentwert ohne wörtliche Textstelle wird abgelehnt', async () => {
  const kat = await ladeKatalog();
  const session = {
    basicForm: 'EWR',
    answers: [],
    fertigmeldung: 'Die Weiche hat 2 Verschlussebenen.',
  };
  const { uebernommen, abgelehnt } = uebernehmeDokumentwerte(kat, session, [
    { angabe: 'zgv_ve', wert: '2', textstelle: 'Hat 99 Verschlussebenen' },
  ]);
  expect(abgelehnt).to.have.length(1);
  expect(abgelehnt[0].grund).to.match(/Textstelle/);
  expect(uebernommen).to.have.length(0);
});

test('Dokumentwert mit korrekter Textstelle und gültigem Typ wird übernommen', async () => {
  const kat = await ladeKatalog();
  const session = {
    basicForm: 'EWR',
    answers: [],
    fertigmeldung: 'Die Weiche hat 2 Verschlussebenen.',
  };
  const { uebernommen, abgelehnt } = uebernehmeDokumentwerte(kat, session, [
    { angabe: 'zgv_ve', wert: '2', textstelle: 'hat 2 Verschlussebenen' },
  ]);
  expect(abgelehnt).to.have.length(0);
  expect(uebernommen).to.have.length(1);
  expect(uebernommen[0].questionId).to.equal('zgv_ve');
  expect(uebernommen[0].answer).to.equal('2');
});
