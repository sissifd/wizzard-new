'use strict';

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
    test('rejects Instandhalter with 403', async () => {
      try {
        await GET('/approve/listPendingSessions()', AUTH_INSTANDHALTER);
        throw new Error('expected 403');
      } catch (err) {
        expect(err.status ?? err.response?.status).toBe(403);
      }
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
