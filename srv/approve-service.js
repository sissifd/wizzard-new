'use strict';

const cds = require('@sap/cds');
const { ladeKatalog } = require('./lib/katalog');
const { ableitenTps, validiere } = require('./lib/weiche');
const flService = require('./fl-port');

const LOG = cds.log('approve-service');

async function _loadSessionFromDb(sessionId) {
  const db = await cds.connect.to('db');
  const row = await db.run(SELECT.one.from('tp.wizard.WizardSession').where({ sessionId }));
  if (!row) return null;
  const answers = JSON.parse(row.answersJson || '[]');
  return { ...row, answers };
}

module.exports = class ApproveService extends cds.ApplicationService {
  async init() {

    this.on('listPendingSessions', async (_req) => {
      const db = await cds.connect.to('db');
      const rows = await db.run(
        SELECT.from('tp.wizard.WizardSession').where({ status: 'submitted' })
      );
      return JSON.stringify(rows);
    });

    this.on('pruefeVollstaendigkeit', async (req) => {
      const { sessionId } = req.data;
      const session = await _loadSessionFromDb(sessionId);
      if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
      const db = await cds.connect.to('db');
      const answerRows = await db.run(
        SELECT.from('tp.wizard.SessionAnswer').where({ session_sessionId: sessionId })
      );
      if (answerRows.length > 0) {
        session.answers = answerRows.map(r => ({
          questionId: r.questionId,
          answer: r.answer,
          source: r.source,
        }));
      }
      const katalog = await ladeKatalog();
      const { offeneAngaben } = ableitenTps(katalog, session);
      const fehlende = offeneAngaben.map(id => {
        const e = katalog.eingaben.find(x => x.ID === id);
        return { id, frage: e?.frage || id, bereich: e?.bereich || '' };
      });
      return {
        vollstaendig: fehlende.length === 0,
        fehlendePflicht: JSON.stringify(fehlende),
      };
    });

    this.on('approve', async (req) => {
      const { sessionId } = req.data;
      const session = await _loadSessionFromDb(sessionId);
      if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
      if (!['submitted', 'editing'].includes(session.status)) {
        return req.error(409, `Session hat Status "${session.status}" — approve erfordert "submitted" oder "editing"`);
      }

      session.status = 'approved';
      session.approvedAt = new Date().toISOString();

      const db = await cds.connect.to('db');
      const answerRows = await db.run(
        SELECT.from('tp.wizard.SessionAnswer').where({ session_sessionId: sessionId })
      );
      if (answerRows.length > 0) {
        session.answers = answerRows.map(r => ({
          questionId: r.questionId,
          answer: r.answer,
          source: r.source,
          herkunft: r.herkunft,
          beleg: r.beleg,
          agentProposal: r.agentProposal,
        }));
      }

      const katalog = await ladeKatalog();
      const { tps } = ableitenTps(katalog, session);
      const validation = validiere(tps);
      if (!validation.valid) {
        session.status = 'failed';
        return req.error(422, `TP-Struktur ungültig: ${validation.warnings.join(', ')}`);
      }

      let result;
      try {
        result = await flService.bulkCreateFunctionalLocations(tps);
      } catch (err) {
        session.status = 'failed';
        return req.error(502, `SAP-Schreibzugriff fehlgeschlagen: ${err.message}`);
      }

      session.status = 'created';
      session.derivedTPCount = tps.length;
      session.creationResult = JSON.stringify(result);

      await db.run(
        UPSERT.into('tp.wizard.WizardSession').entries({
          sessionId: session.sessionId,
          ds100: session.ds100,
          switchNumber: session.switchNumber,
          basicForm: session.basicForm,
          answersJson: JSON.stringify(session.answers),
          status: session.status,
          derivedTPCount: session.derivedTPCount,
          createdAt: session.createdAt,
          submittedAt: session.submittedAt,
          approvedAt: session.approvedAt,
          creationResult: session.creationResult,
        })
      );

      return {
        sessionId,
        created: JSON.stringify(result.created),
        failed: JSON.stringify(result.failed),
        openFields: JSON.stringify([]),
      };
    });

    this.on('reject', async (req) => {
      const { sessionId, reviewComment } = req.data;
      const session = await _loadSessionFromDb(sessionId);
      if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);

      const db = await cds.connect.to('db');
      await db.run(
        UPDATE('tp.wizard.WizardSession')
          .set({ status: 'editing', reviewComment })
          .where({ sessionId })
      );

      LOG.info(`Session ${sessionId} abgelehnt`);
      return {
        sessionId,
        status: 'editing',
        reviewComment,
      };
    });

    return super.init();
  }
};
