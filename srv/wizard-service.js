'use strict';

const cds = require('@sap/cds');
const { randomUUID } = require('node:crypto');
const { ladeKatalog } = require('./lib/katalog');
const { ableitenTps, naechsteFrage, vorgaben, normalisiereWert, pruefeWert } = require('./lib/weiche');

const LOG = cds.log('wizard-service');

// In-memory session store — primary store during active session lifetime.
// After submitSession the session is also in the DB; _loadSessionFromDb
// can rebuild it from there (e.g. after a server restart).
const SESSION_STORE = new Map();

function herkunftVon(a) {
  if (a.herkunft) return a.herkunft;
  switch (a.source) {
    case 'agent-default': return 'Vorgabe';
    case 'auto': return 'Stammdaten';
    case 'agent': return 'Dokument';
    default: return 'Manuell'; // human-confirmed | human-corrected
  }
}

async function _loadSessionFromDb(sessionId) {
  const db = await cds.connect.to('db');
  const row = await db.run(SELECT.one.from('tp.wizard.WizardSession').where({ sessionId }));
  if (!row) return null;
  const answers = JSON.parse(row.answersJson || '[]');
  const session = { ...row, answers, tpPreview: null };
  SESSION_STORE.set(sessionId, session);
  return session;
}

async function _getSession(sessionId) {
  return SESSION_STORE.get(sessionId) || (await _loadSessionFromDb(sessionId));
}

async function _upsertSessionAnswers(db, session, katalog) {
  const eingabeById = new Map(katalog.eingaben.map((e) => [e.ID, e]));
  for (const a of session.answers || []) {
    const e = eingabeById.get(a.questionId);
    await db.run(
      UPSERT.into('tp.wizard.SessionAnswer').entries({
        session_sessionId: session.sessionId,
        questionId: a.questionId,
        questionText: (e && e.frage) || a.questionId,
        area: (e && e.bereich) || '',
        answer: a.answer || '',
        source: a.source || 'auto',
        herkunft: herkunftVon(a),
        beleg: a.beleg || null,
        agentProposal: a.agentProposal || null,
      }),
    );
  }
}

async function _upsertDerivedTPs(db, sessionId, tps) {
  await db.run(DELETE.from('tp.wizard.DerivedTP').where({ session_sessionId: sessionId }));
  for (const tp of tps) {
    await db.run(
      INSERT.into('tp.wizard.DerivedTP').entries({
        session_sessionId: sessionId,
        tpKey: tp.tpKey || '',
        posNr: tp.posNr || '',
        tpLabel: tp.tpLabel || '',
        area: tp.area || '',
        level: tp.level ?? 0,
        parentTpKey: tp.parentTpKey,
        isAutomatic: tp.isAutomatic ?? false,
        planergruppe: tp.planergruppe || '',
        klassen: tp.klassen || '',
        regel: tp.regel ?? null,
        muster: tp.muster || '',
      }),
    );
  }
}

module.exports = (srv) => {
  // ── Create Session ────────────────────────────────────────────────────────
  srv.on('createSession', async (req) => {
    const { ds100, switchNumber, basicForm } = req.data;
    if (!ds100 || !switchNumber || !basicForm) {
      return req.error(400, 'ds100, switchNumber und basicForm sind Pflichtfelder');
    }

    const sessionId = randomUUID();
    const createdAt = new Date().toISOString();
    SESSION_STORE.set(sessionId, {
      sessionId,
      ds100,
      switchNumber,
      basicForm,
      fertigmeldung: req.data.fertigmeldung || null,
      createdBy: req.user.id,
      answers: [],
      status: 'open',
      createdAt,
    });

    // Persist immediately so the session is readable via OData even before submit.
    const db = await cds.connect.to('db');
    await db.run(
      INSERT.into('tp.wizard.WizardSession').entries({
        sessionId,
        ds100,
        switchNumber,
        basicForm,
        fertigmeldung: req.data.fertigmeldung || null,
        answersJson: '[]',
        status: 'open',
        derivedTPCount: 0,
        createdAt,
        submittedAt: null,
        approvedAt: null,
        creationResult: null,
        reviewComment: null,
        createdBy: req.user.id,
      }),
    );

    LOG.info(`Session created: ${sessionId} für ${ds100} Weiche ${switchNumber} (${basicForm})`);
    return { sessionId, message: 'Session erstellt' };
  });

  // ── Submit Answer ─────────────────────────────────────────────────────────
  srv.on('submitAnswer', async (req) => {
    const { sessionId, questionId, answer, source } = req.data;
    const resolvedSource = source || 'human-confirmed';
    const wasInMemory = SESSION_STORE.has(sessionId);
    const session = await _getSession(sessionId);
    if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
    if (!['open', 'editing'].includes(session.status)) return req.error(409, 'Session ist bereits abgeschlossen');

    const katalog = await ladeKatalog();

    const e = katalog.eingaben.find((x) => x.ID === questionId);
    if (e) {
      const norm = normalisiereWert(e, answer);
      const fehler = pruefeWert(e, norm);
      if (fehler) return req.error(400, fehler);
      req.data.answer = norm;
    }
    const normalizedAnswer = req.data.answer;

    const existingIdx = session.answers.findIndex((a) => a.questionId === questionId);
    if (existingIdx >= 0) {
      const prev = session.answers[existingIdx];
      session.answers[existingIdx] = {
        questionId,
        answer: normalizedAnswer,
        source: resolvedSource,
        agentProposal: prev.agentProposal ?? (prev.source === 'agent-default' ? prev.answer : null),
      };
    } else {
      session.answers.push({ questionId, answer: normalizedAnswer, source: resolvedSource, agentProposal: null });
    }

    if (!wasInMemory) {
      SESSION_STORE.set(sessionId, session);
      const db = await cds.connect.to('db');
      await db.run(
        UPSERT.into('tp.wizard.SessionAnswer').entries({
          session_sessionId: sessionId,
          questionId,
          questionText: (e && e.frage) || questionId,
          area: (e && e.bereich) || '',
          answer: normalizedAnswer,
          source: resolvedSource,
          herkunft: herkunftVon({ source: resolvedSource }),
          beleg: null,
          agentProposal: null,
        }),
      );
      const { tps: tpsForSync } = ableitenTps(katalog, session);
      await db.run(
        UPDATE('tp.wizard.WizardSession')
          .set({ answersJson: JSON.stringify(session.answers), derivedTPCount: tpsForSync.length })
          .where({ sessionId }),
      );
    }

    const { tps } = ableitenTps(katalog, session);
    session.tpPreview = tps;

    const nextQ = naechsteFrage(katalog, session);

    return {
      sessionId,
      nextQuestion: JSON.stringify(nextQ),
      tpPreview: JSON.stringify(tps),
    };
  });

  // ── Get Next Question ─────────────────────────────────────────────────────
  srv.on('getNextQuestion', async (req) => {
    const session = SESSION_STORE.get(req.data.sessionId);
    if (!session) return req.error(404, `Session ${req.data.sessionId} nicht gefunden`);
    const katalog = await ladeKatalog();
    return JSON.stringify(naechsteFrage(katalog, session));
  });

  // ── Get TP Preview ────────────────────────────────────────────────────────
  srv.on('getTPPreview', async (req) => {
    const session = await _getSession(req.data.sessionId);
    if (!session) return req.error(404, `Session ${req.data.sessionId} nicht gefunden`);
    const katalog = await ladeKatalog();
    const { tps } = ableitenTps(katalog, session);
    return JSON.stringify(tps);
  });

  // ── Get Open Fields ───────────────────────────────────────────────────────
  srv.on('getOpenFields', async (req) => {
    const session = SESSION_STORE.get(req.data.sessionId);
    if (!session) return req.error(404, `Session ${req.data.sessionId} nicht gefunden`);
    const katalog = await ladeKatalog();
    const { offeneAngaben } = ableitenTps(katalog, session);
    return JSON.stringify(offeneAngaben);
  });

  // ── Optionale TPs ─────────────────────────────────────────────────────────
  srv.on('optionaleTPs', async (req) => {
    const session = await _getSession(req.data.sessionId);
    if (!session) return req.error(404, `Session ${req.data.sessionId} nicht gefunden`);
    const katalog = await ladeKatalog();
    const { tps } = ableitenTps(katalog, session);
    return JSON.stringify(tps.filter((tp) => !tp.isAutomatic));
  });

  // ── Erkläre TP ────────────────────────────────────────────────────────────
  srv.on('erklaereTP', async (req) => {
    const { sessionId, tpKey } = req.data;
    const session = await _getSession(sessionId);
    if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
    const katalog = await ladeKatalog();
    const { tps } = ableitenTps(katalog, session);
    const tp = tps.find((t) => t.tpKey === tpKey);
    if (!tp) return req.error(404, `TP "${tpKey}" nicht in der abgeleiteten Struktur`);
    const regelEintrag = tp.regel != null ? katalog.regeln.find((r) => r.nr === tp.regel) : null;
    return {
      tpKey: tp.tpKey,
      regel: tp.regel != null ? String(tp.regel) : '',
      bedingungen: JSON.stringify(tp.muster ? [tp.muster] : []),
      ergebnis: 'abgeleitet',
      klaerung: regelEintrag?.klaerung ?? null,
    };
  });

  // ── Get Smart Defaults ────────────────────────────────────────────────────
  srv.on('getSmartDefaults', async (req) => {
    const { basicForm } = req.data;
    if (!basicForm) return req.error(400, 'basicForm ist Pflichtfeld');
    const katalog = await ladeKatalog();
    return JSON.stringify(vorgaben(katalog, basicForm));
  });

  // ── Bulk Submit With Defaults ─────────────────────────────────────────────
  srv.on('bulkSubmitWithDefaults', async (req) => {
    const { sessionId } = req.data;
    const session = SESSION_STORE.get(sessionId);
    if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
    if (session.status !== 'open') {
      return req.error(409, `Session hat Status "${session.status}" — bulkSubmitWithDefaults erfordert "open"`);
    }

    const katalog = await ladeKatalog();
    const defaults = vorgaben(katalog, session.basicForm);
    const answeredIds = new Set(session.answers.map((a) => a.questionId));
    let defaultedCount = 0;

    for (const d of defaults) {
      if (!answeredIds.has(d.questionId)) {
        session.answers.push({ questionId: d.questionId, answer: d.defaultAnswer, source: 'agent-default', agentProposal: null });
        answeredIds.add(d.questionId);
        defaultedCount++;
      }
    }

    // Iteratively fill remaining visible required fields with type-appropriate defaults
    {
      let safety = 0;
      while (safety++ < 20) {
        const { offeneAngaben: open } = ableitenTps(katalog, session);
        if (open.length === 0) break;
        let changed = false;
        for (const id of open) {
          if (answeredIds.has(id)) continue;
          const e = katalog.eingaben.find(x => x.ID === id);
          if (!e) continue;
          let val;
          if (e.typ === 'JaNein') val = 'Nein';
          else if (e.typ === 'Menge') val = '0';
          else if (e.typ === 'Auswahl' && e.werte) val = e.werte.split(';')[0];
          if (val !== undefined) {
            session.answers.push({ questionId: id, answer: val, source: 'agent-default', agentProposal: null });
            answeredIds.add(id);
            defaultedCount++;
            changed = true;
          }
        }
        if (!changed) break;
      }
    }

    session.status = 'submitted';
    session.submittedAt = new Date().toISOString();

    const db = await cds.connect.to('db');
    const { tps } = ableitenTps(katalog, session);
    session.tpPreview = tps;

    await db.run(
      UPSERT.into('tp.wizard.WizardSession').entries({
        sessionId: session.sessionId,
        ds100: session.ds100,
        switchNumber: session.switchNumber,
        basicForm: session.basicForm,
        fertigmeldung: session.fertigmeldung || null,
        answersJson: JSON.stringify(session.answers),
        status: session.status,
        derivedTPCount: tps.length,
        createdAt: session.createdAt,
        submittedAt: session.submittedAt,
        approvedAt: null,
        creationResult: null,
        reviewComment: null,
        createdBy: session.createdBy || '',
      }),
    );

    await _upsertSessionAnswers(db, session, katalog);
    await _upsertDerivedTPs(db, session.sessionId, tps);

    SESSION_STORE.delete(sessionId);

    LOG.info(`bulkSubmitWithDefaults: ${defaultedCount} Vorgaben übernommen, Session ${sessionId} eingereicht`);
    return {
      sessionId,
      defaultedCount,
      status: 'submitted',
      message: `${defaultedCount} Standardwerte übernommen — Einreichung erfolgreich`,
    };
  });

  // ── Submit Session ────────────────────────────────────────────────────────
  srv.on('submitSession', async (req) => {
    const { sessionId } = req.data;
    const session = SESSION_STORE.get(sessionId);
    if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
    if (session.status !== 'open') return req.error(409, `Session hat Status "${session.status}" — submitSession erfordert "open"`);

    session.status = 'submitted';
    session.submittedAt = new Date().toISOString();

    const db = await cds.connect.to('db');
    const katalog = await ladeKatalog();
    const { tps } = ableitenTps(katalog, session);
    session.tpPreview = tps;

    await db.run(
      UPSERT.into('tp.wizard.WizardSession').entries({
        sessionId: session.sessionId,
        ds100: session.ds100,
        switchNumber: session.switchNumber,
        basicForm: session.basicForm,
        fertigmeldung: session.fertigmeldung || null,
        answersJson: JSON.stringify(session.answers),
        status: session.status,
        derivedTPCount: tps.length,
        createdAt: session.createdAt,
        submittedAt: session.submittedAt,
        approvedAt: null,
        creationResult: null,
        reviewComment: null,
        createdBy: session.createdBy || '',
      }),
    );

    await _upsertSessionAnswers(db, session, katalog);
    await _upsertDerivedTPs(db, session.sessionId, tps);

    SESSION_STORE.delete(sessionId);

    LOG.info(`Session eingereicht und persistiert: ${sessionId}`);
    return { sessionId, message: 'Einreichung erfolgreich — wartet auf Freigabe' };
  });
};
