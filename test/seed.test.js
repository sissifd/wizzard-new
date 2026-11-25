'use strict';

const cds = require('@sap/cds');
const { expect } = cds.test(__dirname + '/..');

test('Katalog ist vollständig geseedet', async () => {
  const { Eingaben, Regeln, ForlaPlaetze, Bedingungen } = cds.entities('tp.wizard');
  expect(await SELECT.from(Eingaben)).to.have.length(41);
  expect(await SELECT.from(Regeln)).to.have.length(99);
  expect(await SELECT.from(ForlaPlaetze)).to.have.length(348);
  const b = await SELECT.one.from(Bedingungen).where({ regel_nr: 26, pos: 1 });
  expect(b).to.include({ angabe_ID: 'zgv_vsfa', operator: 'EQ', wert: 'Ja' });
});
