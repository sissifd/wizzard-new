'use strict';

const cds = require('@sap/cds');
const { ladeKatalog } = require('./lib/katalog');
const { ableitenTps, validiere, normalisiereWert, pruefeWert } = require('./lib/weiche');
const flService = require('./fl-port');

const LOG = cds.log('approve-service');

async function _loadSessionFromDb(sessionId) {
  const db = await cds.connect.to('db');
  const row = await db.run(SELECT.one.from('tp.wizard.WizardSession').where({ sessionId }));
  if (!row) return null;
  const answers = JSON.parse(row.answersJson || '[]');
  return { ...row, answers };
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

module.exports = class ApproveService extends cds.ApplicationService {
  async init() {

    this.on('listPendingSessions', async (_req) => {
      const db = await cds.connect.to('db');
      const rows = await db.run(
        SELECT.from('tp.wizard.WizardSession')
          .where({ status: { in: ['submitted', 'editing'] } })
          .orderBy('submittedAt desc')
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
          createdBy: session.createdBy || '',
          reviewComment: session.reviewComment || null,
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

    this.on('updateAnswer', async (req) => {
      const { sessionId, questionId, answer, source } = req.data;
      const session = await _loadSessionFromDb(sessionId);
      if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);
      if (!['submitted', 'editing'].includes(session.status)) {
        return req.error(409, `Session hat Status "${session.status}" — updateAnswer erfordert "submitted" oder "editing"`);
      }

      const katalog = await ladeKatalog();
      const e = katalog.eingaben.find((x) => x.ID === questionId);
      if (e) {
        const norm = normalisiereWert(e, answer);
        const fehler = pruefeWert(e, norm);
        if (fehler) return req.error(400, fehler);
        req.data.answer = norm;
      }
      const normalizedAnswer = req.data.answer;

      const db = await cds.connect.to('db');
      const answerRows = await db.run(
        SELECT.from('tp.wizard.SessionAnswer').where({ session_sessionId: sessionId })
      );
      if (answerRows.length > 0) {
        session.answers = answerRows.map((r) => ({
          questionId: r.questionId,
          answer: r.answer,
          source: r.source,
          herkunft: r.herkunft,
          beleg: r.beleg,
          agentProposal: r.agentProposal,
        }));
      }

      const resolvedSource = source || 'thomas-edited';
      const existingIdx = session.answers.findIndex((a) => a.questionId === questionId);
      if (existingIdx >= 0) {
        session.answers[existingIdx] = { questionId, answer: normalizedAnswer, source: resolvedSource };
      } else {
        session.answers.push({ questionId, answer: normalizedAnswer, source: resolvedSource });
      }

      await db.run(
        UPSERT.into('tp.wizard.SessionAnswer').entries({
          session_sessionId: sessionId,
          questionId,
          questionText: (e && e.frage) || questionId,
          area: (e && e.bereich) || '',
          answer: normalizedAnswer,
          source: resolvedSource,
          herkunft: 'Manuell',
          beleg: null,
          agentProposal: null,
        }),
      );

      const { tps } = ableitenTps(katalog, session);
      await _upsertDerivedTPs(db, sessionId, tps);
      await db.run(
        UPDATE('tp.wizard.WizardSession')
          .set({ answersJson: JSON.stringify(session.answers), derivedTPCount: tps.length })
          .where({ sessionId }),
      );

      return { sessionId, questionId, tpPreview: JSON.stringify(tps) };
    });

    this.on('askAssistant', async (req) => {
      const { sessionId, question } = req.data;
      const session = await _loadSessionFromDb(sessionId);
      if (!session) return req.error(404, `Session ${sessionId} nicht gefunden`);

      const db = await cds.connect.to('db');
      const [answerRows, tpRows] = await Promise.all([
        db.run(SELECT.from('tp.wizard.SessionAnswer').where({ session_sessionId: sessionId })),
        db.run(SELECT.from('tp.wizard.DerivedTP').where({ session_sessionId: sessionId })),
      ]);

      const tpSummary = tpRows.slice(0, 20).map(tp => `${tp.tpKey.substring(16)} (${tp.isAutomatic ? 'A' : 'O'})`).join(', ') + (tpRows.length > 20 ? ` … +${tpRows.length - 20}` : '') || '(keine)';

      // Angaben nach Quelle aufschlüsseln
      const confirmed = answerRows.filter(a => a.source === 'human-confirmed' || a.source === 'human-corrected');
      const defaults = answerRows.filter(a => a.source === 'agent-default');
      const other = answerRows.filter(a => a.source && !['human-confirmed', 'human-corrected', 'agent-default'].includes(a.source));

      const formatAnswers = (rows, max = 30) => {
        const items = rows.filter(a => a.answer).slice(0, max).map(a => `${a.questionId}=${a.answer}`);
        return items.length > 0 ? items.join('; ') + (rows.length > max ? ` … +${rows.length - max}` : '') : '(keine)';
      };

      const systemPrompt = [
        'Du bist Prüfassistent für eine SAP-Weichenaufnahme (TP-Wizard).',
        `Weiche: ${session.ds100} ${session.switchNumber} (${session.basicForm})`,
        `Status: ${session.status}`,
        `Fertigmeldung: ${session.fertigmeldung ? 'vorhanden' : 'NICHT vorhanden — nicht abgeglichen'}`,
        '',
        `Abgeleitete TPs (${tpRows.length}): ${tpSummary}`,
        '',
        `=== Angaben (${answerRows.length} gesamt) ===`,
        `Vom Manuell bestätigt (${confirmed.length}): ${formatAnswers(confirmed)}`,
        `UNBESTÄTIGTE Vorgaben (${defaults.length}): ${formatAnswers(defaults)}`,
        other.length > 0 ? `Sonstige (${other.length}): ${formatAnswers(other)}` : '',
        '',
        'WICHTIG für deine Prüfung:',
        `- Es gibt ${defaults.length} unbestätigte Vorgaben (source=agent-default). Diese wurden automatisch aus dem Regelwerk übernommen, aber NICHT vom Instandhalter bestätigt.`,
        '- Unbestätigte Vorgaben sind ein Risiko: Der Approver sollte prüfen, ob die Vorgabewerte plausibel sind.',
        '- Die Fertigmeldung wurde ' + (session.fertigmeldung ? 'hochgeladen und kann als Beleg herangezogen werden.' : 'NICHT hochgeladen — es fehlt der dokumentarische Beleg.'),
        '',
        'Beantworte fachliche Fragen zu dieser Weiche präzise und auf Deutsch. Halte Antworten unter 300 Wörtern.',
      ].filter(Boolean).join('\n');

      try {
        const { OrchestrationClient } = await import('@sap-ai-sdk/langchain');
        const client = new OrchestrationClient(
          { promptTemplating: { model: { name: 'gpt-5.5', params: { max_tokens: 2048 } } } },
          { streaming: false, maxRetries: 0 }
        );
        const response = await client.invoke([
          { role: 'system', content: systemPrompt },
          { role: 'user', content: question },
        ]);
        // GPT-5 Reasoning: content may be empty string; check additional_kwargs for reasoning output
        let answer = typeof response.content === 'string'
          ? response.content
          : Array.isArray(response.content)
            ? response.content.map(c => typeof c === 'string' ? c : c.text ?? '').join('')
            : '';
        // Fallback: reasoning output for GPT-5/5.5
        if (!answer && response.additional_kwargs?.reasoning_summary) {
          answer = response.additional_kwargs.reasoning_summary;
        }
        if (!answer && response.additional_kwargs?.reasoning) {
          answer = response.additional_kwargs.reasoning;
        }
        if (!answer) {
          LOG.warn('askAssistant: empty response from GPT-5.5', JSON.stringify(response).substring(0, 500));
          answer = 'Die KI hat keine Antwort geliefert. Bitte erneut versuchen.';
        }
        return { answer, source: 'GPT-5.5 · AI Core' };
      } catch (err) {
        LOG.error('askAssistant AI Core error:', err.message, err.cause?.message, JSON.stringify(err.response?.data)?.substring(0,500));
        return req.error(502, 'AI-Anfrage fehlgeschlagen');
      }
    });

    return super.init();
  }
};
