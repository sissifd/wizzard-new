'use strict';

process.env.FL_MOCK = 'true';

const cds = require('@sap/cds');

const { GET, POST, PATCH } = cds.test(__dirname + '/..');

const AUTH = { auth: { username: 'instandhalter', password: 'initial' } };
const WRONG_ROLE_AUTH = { auth: { username: 'approver', password: 'initial' } };
const AUTH_APPROVER = { auth: { username: 'approver', password: 'initial' } };

// NRB_W806 golden answers — grundbauform comes from createSession(basicForm:'EWR'),
// _betriebsstelle and _weichennummer go into ds100/switchNumber, so both are excluded here.
const NRB_W806_ANSWERS = [
  { questionId: 'radius', answer: '7000' },
  { questionId: 'rueckbaustatus', answer: '0' },
  { questionId: 'stw_bauform', answer: 'SELSL60N' },
  { questionId: 'zgv_ve', answer: '8' },
  { questionId: 'zgv_vsfa', answer: 'Ja' },
  { questionId: 'zgv_fwip', answer: 'Nein' },
  { questionId: 'zgv_rhs', answer: 'Nein' },
  { questionId: 'zgv_ri', answer: 'Nein' },
  { questionId: 'zgv_zp', answer: '7' },
  { questionId: 'zgv_zp_vsfa', answer: 'Ja' },
  { questionId: 'zgv_zpr', answer: '0' },
  { questionId: 'zgv_zr', answer: '11' },
  { questionId: 'zgv_hv', answer: '0' },
  { questionId: 'zgv_dv', answer: '0' },
  { questionId: 'hz_bauart', answer: '2' },
  { questionId: 'hz_nh', answer: '0' },
  { questionId: 'hz_ve', answer: '3' },
  { questionId: 'hz_vsfa', answer: 'Ja' },
  { questionId: 'hz_zr', answer: '3' },
  { questionId: 'hz_hv', answer: '0' },
  { questionId: 'rsa', answer: '2' },
  { questionId: 'antrieb_art', answer: 'elektromechanisch' },
  { questionId: 'zgv_wa', answer: '2' },
  { questionId: 'zgv_prss', answer: 'Ja' },
  { questionId: 'hz_wa', answer: '1' },
  { questionId: 'wsig', answer: '1' },
  { questionId: 'wsig_lp', answer: '1' },
  { questionId: 'siwes', answer: 'Nein' },
  { questionId: 'wue', answer: 'Ja' },
  { questionId: 'iso_orte', answer: 'ZUBA-ZGV-L;ZUBA-ZGV-R;ZSBA-BSRLL;ZSBA-ZGHZL;ZSBA-BSRLR;ZSBA-ZGHZR;HZ-ABRLL--;HZ-ABRLR--' },
  { questionId: 'heizung', answer: 'EEH' },
];

describe('WizardService — Anlage-Flow (Instandhalter)', () => {
  let sessionId;

  // ── Auth rejection ─────────────────────────────────────────────────────────

  test('direct PATCH on Sessions is rejected (read-only projection)', async () => {
    // The Sessions projection is @readonly — direct OData writes must be blocked.
    try {
      await PATCH('/wizard/Sessions/nonexistent-id', { status: 'approved' }, AUTH);
      throw new Error('expected 4xx but request succeeded');
    } catch (err) {
      const status = err.status ?? err.response?.status;
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(500);
    }
  });

  test('unauthenticated request is rejected with 401', async () => {
    try {
      await POST('/wizard/createSession', { ds100: 'X', switchNumber: '1', basicForm: 'EWR' });
      throw new Error('expected 401 but request succeeded');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(401);
    }
  });

  test('any authenticated user can call submitAnswer (no role guards in BTP deployment)', async () => {
    // Since roles were removed for BTP deployment (@requires: 'authenticated-user'),
    // the approver user can also access wizard endpoints.
    // This test verifies the endpoint is reachable, not that it's rejected.
    try {
      await POST('/wizard/submitAnswer', { sessionId: 'any', questionId: 'any', answer: 'any', source: 'human-confirmed' }, WRONG_ROLE_AUTH);
      // 404 (session not found) is acceptable — means auth passed
    } catch (err) {
      const status = err.status ?? err.response?.status;
      expect([404, 400]).toContain(status); // auth passed, session just doesn't exist
    }
  });

  // ── Happy path ─────────────────────────────────────────────────────────────

  test('createSession returns a sessionId', async () => {
    const { data } = await POST(
      '/wizard/createSession',
      { ds100: 'NRB', switchNumber: '806', basicForm: 'EWR' },
      AUTH,
    );
    expect(typeof data.sessionId).toBe('string');
    expect(data.sessionId.length).toBeGreaterThan(0);
    sessionId = data.sessionId;
  });

  test('submitAnswer for each golden answer — tpPreview grows to 110', async () => {
    expect(sessionId).toBeDefined();
    let lastCount = 0;
    for (const { questionId, answer } of NRB_W806_ANSWERS) {
      const { data } = await POST(
        '/wizard/submitAnswer',
        { sessionId, questionId, answer, source: 'human-confirmed' },
        AUTH,
      );
      const tps = JSON.parse(data.tpPreview);
      expect(tps.length).toBeGreaterThanOrEqual(lastCount);
      lastCount = tps.length;
    }
    expect(lastCount).toBe(110);
  });

  test('submitSession persists session with status=submitted and derivedTPCount=110', async () => {
    expect(sessionId).toBeDefined();

    const { data } = await POST('/wizard/submitSession', { sessionId }, AUTH);
    expect(data.sessionId).toBe(sessionId);

    // Verify DB persistence
    const { WizardSession, DerivedTP } = cds.entities('tp.wizard');
    const session = await SELECT.one.from(WizardSession).where({ sessionId });
    expect(session).not.toBeNull();
    expect(session.status).toBe('submitted');
    expect(session.derivedTPCount).toBe(110);

    const tps = await SELECT.from(DerivedTP).where({ session_sessionId: sessionId });
    expect(tps).toHaveLength(110);
  });

  test('getTPPreview returns 110 TPs for the submitted session', async () => {
    expect(sessionId).toBeDefined();
    const { data } = await GET(`/wizard/getTPPreview(sessionId='${sessionId}')`, AUTH);
    const tps = JSON.parse(data.value);
    expect(tps).toHaveLength(110);
  });
});

describe('submitAnswer — validation (gap a)', () => {
  let sessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '820', basicForm: 'EWR' }, AUTH);
    sessionId = data.sessionId;
  });

  test('rejects invalid Menge value with 400 and German text', async () => {
    try {
      await POST('/wizard/submitAnswer', { sessionId, questionId: 'zgv_ve', answer: 'acht', source: 'human-confirmed' }, AUTH);
      throw new Error('expected 400');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(400);
      const msg = (err.message ?? err.response?.data?.error?.message ?? '').toLowerCase();
      expect(msg).toMatch(/ganze zahl|ungültig/i);
    }
  });

  test('normalises JaNein case before accepting (ja → Ja)', async () => {
    const { data } = await POST('/wizard/submitAnswer', { sessionId, questionId: 'zgv_vsfa', answer: 'ja', source: 'human-confirmed' }, AUTH);
    expect(data.sessionId).toBe(sessionId);
  });
});

describe('submitAnswer — DB-session editing (gap c)', () => {
  let editingSessionId;
  beforeAll(async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '821', basicForm: 'EWR' }, AUTH);
    editingSessionId = c.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: editingSessionId }, AUTH);
    await POST('/approve/reject', { sessionId: editingSessionId, reviewComment: 'Test-Ablehnung' }, AUTH_APPROVER);
  });

  test('submitAnswer succeeds on an editing session loaded from DB', async () => {
    const { data } = await POST('/wizard/submitAnswer', {
      sessionId: editingSessionId, questionId: 'zgv_vsfa', answer: 'Nein', source: 'human-corrected',
    }, AUTH);
    expect(data.sessionId).toBe(editingSessionId);
  });

  test('updated answer is persisted in DB', async () => {
    const { SessionAnswer } = cds.entities('tp.wizard');
    const row = await SELECT.one.from(SessionAnswer).where({ session_sessionId: editingSessionId, questionId: 'zgv_vsfa' });
    expect(row).not.toBeNull();
    expect(row.answer).toBe('Nein');
  });
});

describe('Sessions — ownership filter and audit timestamps (gaps b + i)', () => {
  let ownSessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '830', basicForm: 'EWR' }, AUTH);
    ownSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: ownSessionId }, AUTH);
  });

  test('GET /wizard/Sessions returns own session with createdAt and submittedAt', async () => {
    const { data } = await GET('/wizard/Sessions', AUTH);
    const sessions = data.value ?? (Array.isArray(data) ? data : []);
    const found = sessions.find((s) => s.sessionId === ownSessionId);
    expect(found).toBeDefined();
    expect(found.createdAt).toBeTruthy();
    expect(found.submittedAt).toBeTruthy();
  });

  test('Approver cannot read Instandhalter sessions via /wizard/Sessions', async () => {
    try {
      const { data } = await GET('/wizard/Sessions', AUTH_APPROVER);
      // @restrict should block non-Instandhalter; might 403 or return empty set
      const sessions = data.value ?? (Array.isArray(data) ? data : []);
      const found = sessions.find((s) => s.sessionId === ownSessionId);
      expect(found).toBeUndefined(); // empty set is also acceptable
    } catch (err) {
      expect([401, 403]).toContain(err.status ?? err.response?.status);
    }
  });

  test('Sessions row contains createdBy equal to instandhalter user id', async () => {
    const { WizardSession } = cds.entities('tp.wizard');
    const row = await SELECT.one.from(WizardSession).where({ sessionId: ownSessionId });
    expect(row).not.toBeNull();
    expect(row.createdBy).toBe('instandhalter');
  });
});

describe('optionaleTPs (gap e)', () => {
  let optSessionId;
  beforeAll(async () => {
    const { data } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '850', basicForm: 'EWR' }, AUTH);
    optSessionId = data.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: optSessionId }, AUTH);
  });

  test('returns JSON array of conditional TPs (isAutomatic=false)', async () => {
    const { data } = await GET(`/wizard/optionaleTPs(sessionId='${optSessionId}')`, AUTH);
    const tps = JSON.parse(data.value);
    expect(Array.isArray(tps)).toBe(true);
    tps.forEach((tp) => expect(tp.isAutomatic).toBe(false));
  });
});

describe('erklaereTP (gap f)', () => {
  let explSessionId;
  let firstConditionalTpKey;
  beforeAll(async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '851', basicForm: 'EWR' }, AUTH);
    explSessionId = c.sessionId;
    await POST('/wizard/bulkSubmitWithDefaults', { sessionId: explSessionId }, AUTH);
    const { data: opt } = await GET(`/wizard/optionaleTPs(sessionId='${explSessionId}')`, AUTH);
    const tps = JSON.parse(opt.value);
    firstConditionalTpKey = tps[0]?.tpKey;
  });

  test('returns explanation for a known conditional TP', async () => {
    if (!firstConditionalTpKey) { console.warn('No conditional TPs found — skipping'); return; }
    const { data } = await GET(`/wizard/erklaereTP(sessionId='${explSessionId}',tpKey='${firstConditionalTpKey}')`, AUTH);
    expect(data.tpKey).toBe(firstConditionalTpKey);
    expect(data.regel).toBeTruthy();
  });

  test('returns 404 for unknown tpKey', async () => {
    try {
      await GET(`/wizard/erklaereTP(sessionId='${explSessionId}',tpKey='NONEXISTENT')`, AUTH);
      throw new Error('expected 404');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(404);
    }
  });
});

describe('erlaeuterung catalog field (gap g)', () => {
  test('getNextQuestion response includes erlaeuterung field', async () => {
    const { data: c } = await POST('/wizard/createSession', { ds100: 'NRB', switchNumber: '860', basicForm: 'EWR' }, AUTH);
    const { data } = await GET(`/wizard/getNextQuestion(sessionId='${c.sessionId}')`, AUTH);
    const q = JSON.parse(data.value);
    expect(q).toHaveProperty('erlaeuterung'); // may be null — field must exist on the catalog entry
  });
});
