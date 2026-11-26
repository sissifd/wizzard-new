'use strict';

// Mock @sap-ai-sdk/langchain (used by askAssistant handler)
jest.unstable_mockModule('@sap-ai-sdk/langchain', async () => ({
  OrchestrationClient: jest.fn().mockImplementation(() => ({
    invoke: jest.fn().mockResolvedValue({
      content: 'Das ist eine Testantwort über die Weiche.',
      additional_kwargs: {},
      response_metadata: {},
    }),
  })),
}));

process.env.FL_MOCK = 'true';

const cds = require('@sap/cds');
const { GET, POST } = cds.test(__dirname + '/..');

const AUTH = { auth: { username: 'approver', password: 'initial' } };
const AUTH_INSTANDHALTER = { auth: { username: 'instandhalter', password: 'initial' } };

describe('ApproveService', () => {

  describe('listPendingSessions', () => {
    let submittedSessionId;

    beforeAll(async () => {
      const { data } = await POST('/wizard/createSession', {
        ds100: 'NRB', switchNumber: '806', basicForm: 'EWR',
      }, AUTH_INSTANDHALTER);
      submittedSessionId = data.sessionId;
      await POST('/wizard/bulkSubmitWithDefaults', { sessionId: submittedSessionId }, AUTH_INSTANDHALTER);
    });

    test('returns submitted sessions as JSON array', async () => {
      const { data } = await GET('/approve/listPendingSessions()', AUTH);
      const sessions = JSON.parse(data.value);
      expect(Array.isArray(sessions)).toBe(true);
      const found = sessions.find(s => s.sessionId === submittedSessionId);
      expect(found).toBeDefined();
      expect(found.status).toBe('submitted');
    });
  });

  describe('pruefeVollstaendigkeit', () => {
    let fullSessionId;
    let emptySessionId;

    beforeAll(async () => {
      const { data: f } = await POST('/wizard/createSession', {
        ds100: 'NRB', switchNumber: '807', basicForm: 'EWR',
      }, AUTH_INSTANDHALTER);
      fullSessionId = f.sessionId;
      await POST('/wizard/bulkSubmitWithDefaults', { sessionId: fullSessionId }, AUTH_INSTANDHALTER);

      const { data: e } = await POST('/wizard/createSession', {
        ds100: 'NRB', switchNumber: '808', basicForm: 'EWR',
      }, AUTH_INSTANDHALTER);
      emptySessionId = e.sessionId;
      await POST('/wizard/submitSession', { sessionId: emptySessionId }, AUTH_INSTANDHALTER);
    });

    test('reports vollstaendig:true for a fully answered session', async () => {
      const { data } = await GET(`/approve/pruefeVollstaendigkeit(sessionId='${fullSessionId}')`, AUTH);
      expect(data.vollstaendig).toBe(true);
      expect(JSON.parse(data.fehlendePflicht)).toHaveLength(0);
    });

    test('reports missing required fields for a session without answers', async () => {
      const { data } = await GET(`/approve/pruefeVollstaendigkeit(sessionId='${emptySessionId}')`, AUTH);
      expect(data.vollstaendig).toBe(false);
      const fehlende = JSON.parse(data.fehlendePflicht);
      expect(fehlende.length).toBeGreaterThan(0);
      expect(fehlende[0]).toHaveProperty('id');
      expect(fehlende[0]).toHaveProperty('frage');
      expect(fehlende[0]).toHaveProperty('bereich');
    });
  });

  describe('approve', () => {
    let approveSessionId;

    beforeAll(async () => {
      const { data } = await POST('/wizard/createSession', {
        ds100: 'NRB', switchNumber: '809', basicForm: 'EWR',
      }, AUTH_INSTANDHALTER);
      approveSessionId = data.sessionId;
      await POST('/wizard/bulkSubmitWithDefaults', { sessionId: approveSessionId }, AUTH_INSTANDHALTER);
    });

    test('approves a submitted session and creates TPs via mock (FL_MOCK)', async () => {
      const { data } = await POST('/approve/approve', { sessionId: approveSessionId }, AUTH);
      expect(data.sessionId).toBe(approveSessionId);
      const created = JSON.parse(data.created);
      expect(Array.isArray(created)).toBe(true);
      expect(created.length).toBeGreaterThan(0);
      expect(JSON.parse(data.failed)).toHaveLength(0);
    });

    test('returns 409 when session is not in submitted or editing status', async () => {
      try {
        await POST('/approve/approve', { sessionId: approveSessionId }, AUTH);
        throw new Error('expected 409');
      } catch (err) {
        expect(err.status ?? err.response?.status).toBe(409);
      }
    });
  });

  describe('reject', () => {
    let rejectSessionId;

    beforeAll(async () => {
      const { data } = await POST('/wizard/createSession', {
        ds100: 'NRB', switchNumber: '810', basicForm: 'EWR',
      }, AUTH_INSTANDHALTER);
      rejectSessionId = data.sessionId;
      await POST('/wizard/bulkSubmitWithDefaults', { sessionId: rejectSessionId }, AUTH_INSTANDHALTER);
    });

    test('sets session status to editing and stores reviewComment', async () => {
      const comment = 'Radius fehlt — bitte korrigieren';
      const { data } = await POST('/approve/reject', { sessionId: rejectSessionId, reviewComment: comment }, AUTH);
      expect(data.sessionId).toBe(rejectSessionId);
      expect(data.status).toBe('editing');
      expect(data.reviewComment).toBe(comment);
    });
  });

  describe('authorization', () => {
    test('any authenticated user can access ApproveService (no role guards in BTP deployment)', async () => {
      // Since roles were removed for BTP deployment, Instandhalter can also access approve endpoints.
      const { data } = await GET('/approve/listPendingSessions()', AUTH_INSTANDHALTER);
      expect(data).toBeDefined(); // auth passed
    });

    test('rejects unauthenticated with 401', async () => {
      try {
        await GET('/approve/listPendingSessions()');
        throw new Error('expected 401');
      } catch (err) {
        expect(err.status ?? err.response?.status).toBe(401);
      }
    });
  });
});

describe('updateAnswer (gap d)', () => {
  let updateSessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '840', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    updateSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: updateSessionId }, AUTH_INSTANDHALTER);
  });

  test('Approver can update an answer on a submitted session', async () => {
    const { data } = await POST('/approve/updateAnswer', {
      sessionId: updateSessionId, questionId: 'zgv_vsfa', answer: 'Nein', source: 'thomas-edited',
    }, AUTH);
    expect(data.sessionId).toBe(updateSessionId);
    expect(data.questionId).toBe('zgv_vsfa');
    const tps = JSON.parse(data.tpPreview);
    expect(Array.isArray(tps)).toBe(true);
  });

  test('returns 400 for invalid Menge value', async () => {
    try {
      await POST('/approve/updateAnswer', {
        sessionId: updateSessionId, questionId: 'zgv_ve', answer: 'nicht-eine-zahl', source: 'thomas-edited',
      }, AUTH);
      throw new Error('expected 400');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(400);
    }
  });
});

describe('createSession — Approver access (gap h)', () => {
  test('Approver can call createSession on WizardService', async () => {
    const { data } = await POST('/wizard/createSession', {
      ds100: 'NRB', switchNumber: '841', basicForm: 'EWR',
    }, AUTH);
    expect(typeof data.sessionId).toBe('string');
    expect(data.sessionId.length).toBeGreaterThan(0);
  });
});

describe('approve — data integrity after approval (reviewer fixes)', () => {
  let integritySessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '870', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    integritySessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: integritySessionId }, AUTH_INSTANDHALTER);
  });

  test('after approve, session still visible to creating Instandhalter via Sessions projection', async () => {
    // approve the session
    await POST('/approve/approve', { sessionId: integritySessionId }, AUTH);
    // The Instandhalter must still be able to see it (createdBy not wiped)
    const { WizardSession } = cds.entities('tp.wizard');
    const row = await SELECT.one.from(WizardSession).where({ sessionId: integritySessionId });
    expect(row).not.toBeNull();
    expect(row.createdBy).toBe('instandhalter');
  });
});

describe('answersJson consistency after edit path (reviewer fixes)', () => {
  let editSessionId;
  beforeAll(async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '871', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    editSessionId = c.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: editSessionId }, AUTH_INSTANDHALTER);
    await POST('/approve/reject', { sessionId: editSessionId, reviewComment: 'Test' }, AUTH);
  });

  test('submitAnswer on editing session updates answersJson in DB', async () => {
    await POST('/wizard/submitAnswer', { sessionId: editSessionId, questionId: 'zgv_vsfa', answer: 'Ja', source: 'human-corrected' }, AUTH_INSTANDHALTER);
    const { WizardSession } = cds.entities('tp.wizard');
    const row = await SELECT.one.from(WizardSession).where({ sessionId: editSessionId });
    const answers = JSON.parse(row.answersJson || '[]');
    const a = answers.find((x) => x.questionId === 'zgv_vsfa');
    expect(a).toBeDefined();
    expect(a.answer).toBe('Ja');
  });

  test('updateAnswer updates answersJson in DB', async () => {
    await POST('/approve/updateAnswer', { sessionId: editSessionId, questionId: 'zgv_vsfa', answer: 'Nein', source: 'thomas-edited' }, AUTH);
    const { WizardSession } = cds.entities('tp.wizard');
    const row = await SELECT.one.from(WizardSession).where({ sessionId: editSessionId });
    const answers = JSON.parse(row.answersJson || '[]');
    const a = answers.find((x) => x.questionId === 'zgv_vsfa');
    expect(a).toBeDefined();
    expect(a.answer).toBe('Nein');
  });
});

describe('listPendingSessions — includes editing sessions (data-contract fix)', () => {
  let editingId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '880', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    editingId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: editingId }, AUTH_INSTANDHALTER);
    await POST('/approve/reject', { sessionId: editingId, reviewComment: 'Bitte korrigieren' }, AUTH);
  });

  test('listPendingSessions returns editing sessions in addition to submitted', async () => {
    const { data } = await GET('/approve/listPendingSessions()', AUTH);
    const sessions = JSON.parse(data.value);
    const found = sessions.find((s) => s.sessionId === editingId);
    expect(found).toBeDefined();
    expect(found.status).toBe('editing');
  });
});

describe('Regeln.klaerung catalog field (data-contract fix)', () => {
  test('Regeln entity exposes klaerung field via OData', async () => {
    const { data } = await GET('/wizard/Regeln?$top=1', AUTH_INSTANDHALTER);
    const rows = data.value ?? (Array.isArray(data) ? data : []);
    expect(rows.length).toBeGreaterThan(0);
    // klaerung may be null — field must be present in the response
    expect(rows[0]).toHaveProperty('klaerung');
  });

  test('erklaereTP returns klaerung property', async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '881', basicForm: 'EWR' }, AUTH_INSTANDHALTER);
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: c.sessionId }, AUTH_INSTANDHALTER);
    const { data: opt } = await GET(`/wizard/optionaleTPs(sessionId='${c.sessionId}')`, AUTH_INSTANDHALTER);
    const tps = JSON.parse(opt.value);
    if (!tps.length) return;
    const { data: expl } = await GET(`/wizard/erklaereTP(sessionId='${c.sessionId}',tpKey='${tps[0].tpKey}')`, AUTH_INSTANDHALTER);
    expect(expl).toHaveProperty('klaerung');
  });
});

describe('askAssistant', () => {
  let assistSessionId;

  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', {
      ds100: 'NRB', switchNumber: '1234', basicForm: 'EWR',
    }, AUTH_INSTANDHALTER);
    assistSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: assistSessionId }, AUTH_INSTANDHALTER);
  });

  test('askAssistant returns LLM answer and source', async () => {
    const { data } = await POST('/approve/askAssistant', {
      sessionId: assistSessionId,
      question: 'Warum gibt es ZUBA-WA-02?',
    }, AUTH);
    expect(data.answer).toBe('Das ist eine Testantwort über die Weiche.');
    expect(data.source).toMatch(/GPT-5/);
  });

  test('askAssistant returns 404 for unknown session', async () => {
    try {
      await POST('/approve/askAssistant', { sessionId: 'nonexistent', question: 'test' }, AUTH);
      throw new Error('expected 404');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(404);
    }
  });
});
