'use strict';

const cds = require('@sap/cds');

const { GET, POST } = cds.test(__dirname + '/..');

const AUTH = { auth: { username: 'instandhalter', password: 'initial' } };

// WizardAgentService is a pure delegation layer: each agent tool calls the
// corresponding WizardService action/function. We test the actual delegation
// targets here (WizardService at /wizard) to verify the tool contracts work
// end-to-end without requiring A2A JSON-RPC message routing.
describe('WizardAgentService — Tool Delegation (via WizardService)', () => {
  let sessionId;

  test('weicheAnlegen → createSession creates a session', async () => {
    const { data } = await POST('/wizard/createSession', {
      ds100: 'NRB', switchNumber: '806', basicForm: 'EWR',
    }, AUTH);
    expect(typeof data.sessionId).toBe('string');
    expect(data.sessionId.length).toBeGreaterThan(0);
    sessionId = data.sessionId;
  });

  test('naechsteFrage → getNextQuestion returns next question', async () => {
    expect(sessionId).toBeDefined();
    const { data } = await GET(`/wizard/getNextQuestion(sessionId='${sessionId}')`, AUTH);
    const q = JSON.parse(data.value);
    expect(q).not.toBeNull();
    expect(typeof q.id).toBe('string');
  });

  test('angabeBeantworten → submitAnswer persists answer and returns nextQuestion + tpPreview', async () => {
    expect(sessionId).toBeDefined();
    const { data } = await POST('/wizard/submitAnswer', {
      sessionId, questionId: 'radius', answer: '7000', source: 'human-confirmed',
    }, AUTH);
    expect(typeof data.nextQuestion).toBe('string');
    expect(typeof data.tpPreview).toBe('string');
    const tps = JSON.parse(data.tpPreview);
    expect(Array.isArray(tps)).toBe(true);
  });

  test('vorschau → getTPPreview returns current TP list', async () => {
    expect(sessionId).toBeDefined();
    const { data } = await GET(`/wizard/getTPPreview(sessionId='${sessionId}')`, AUTH);
    const tps = JSON.parse(data.value);
    expect(Array.isArray(tps)).toBe(true);
  });

  test('einreichen → submitSession delegates to WizardService — returns sessionId or business error', async () => {
    expect(sessionId).toBeDefined();
    try {
      const { data } = await POST('/wizard/submitSession', { sessionId }, AUTH);
      expect(typeof data.sessionId).toBe('string');
    } catch (err) {
      // Incomplete session → business error is the expected path in this smoke test
      const status = err.status ?? err.response?.status;
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(500);
    }
  });
});

describe('WizardAgentService — A2A Transport Smoke', () => {
  test('agent card is served without LLM and lists all 5 skills', async () => {
    const { data } = await GET('/a2a/wizard-agent/.well-known/agent-card.json', AUTH);
    expect(Array.isArray(data.skills)).toBe(true);
    const skillIds = data.skills.map(s => s.id);
    expect(skillIds).toContain('call-weicheAnlegen');
    expect(skillIds).toContain('call-naechsteFrage');
    expect(skillIds).toContain('call-angabeBeantworten');
    expect(skillIds).toContain('call-vorschau');
    expect(skillIds).toContain('call-einreichen');
  });

  test('agent card rejects unauthenticated request with 401', async () => {
    try {
      await GET('/a2a/wizard-agent/.well-known/agent-card.json');
      throw new Error('expected 401');
    } catch (err) {
      expect(err.status ?? err.response?.status).toBe(401);
    }
  });
});
