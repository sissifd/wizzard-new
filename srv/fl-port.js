'use strict';

const cds = require('@sap/cds');
const LOG = cds.log('fl-service');

if (process.env.FL_MOCK === 'true') {
  module.exports = require('./fl-service-mock');
} else {
  let s4hFl = null;

  async function getServices() {
    if (!s4hFl) s4hFl = await cds.connect.to('S4H_FL');
    return { s4hFl };
  }

  async function bulkCreateFunctionalLocations(tps) {
    const created = [];
    const failed = [];
    try {
      const { s4hFl } = await getServices();
      for (const tp of tps) {
        try {
          await s4hFl.run(INSERT.into('FunctionalLocation').entries({
            FunctionalLocation: tp.tpKey,
            FunctionalLocationName: tp.tpLabel || tp.tpKey,
            TechObjIsEquipInstallation: false,
          }));
          created.push(tp.tpKey);
        } catch (itemErr) {
          LOG.warn(`Failed to create TP ${tp.tpKey}: ${itemErr.message}`);
          failed.push({ tpKey: tp.tpKey, error: itemErr.message });
        }
      }
      return { created, failed };
    } catch (err) {
      LOG.error(`SAP-Schreibzugriff fehlgeschlagen — Cloud Connector oder API-Fehler: ${err.message}`);
      return { created, failed: tps.map(tp => ({ tpKey: tp.tpKey, error: err.message })) };
    }
  }

  module.exports = { bulkCreateFunctionalLocations };
}
