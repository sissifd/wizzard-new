import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WizardApi } from './client';

function fetchMock(body: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      statusText: `HTTP ${status}`,
      json: () => Promise.resolve(body),
    })
  );
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe('WizardApi', () => {
  it('submitAnswer parses JSON-string nextQuestion and tpPreview', async () => {
    fetchMock({
      nextQuestion: JSON.stringify({ id: 'radius', answerType: 'Zahl', options: [], required: false }),
      tpPreview: JSON.stringify([{ tpKey: 'x' }]),
    });
    const r = await WizardApi.submitAnswer('s', 'q', '1', 'human-confirmed');
    expect(r.nextQuestion?.id).toBe('radius');
    expect(r.tpPreview).toHaveLength(1);
  });

  it('submitAnswer maps null nextQuestion', async () => {
    fetchMock({ nextQuestion: 'null', tpPreview: '[]' });
    expect((await WizardApi.submitAnswer('s', 'q', '1', 'x')).nextQuestion).toBeNull();
  });

  it('non-2xx throws BackendError with backend message', async () => {
    fetchMock({ error: { message: '"abc" ist ungültig für radius: erwartet eine Zahl' } }, 400);
    await expect(
      WizardApi.submitAnswer('s', 'radius', 'abc', 'human-confirmed')
    ).rejects.toMatchObject({
      status: 400,
      message: '"abc" ist ungültig für radius: erwartet eine Zahl',
    });
  });

  it('createSession posts to /wizard/createSession', async () => {
    fetchMock({ sessionId: 'abc-123' });
    const result = await WizardApi.createSession('NI', '2006', 'EWR');
    expect(result.sessionId).toBe('abc-123');
  });

  it('listMySessions returns .value array', async () => {
    fetchMock({ value: [{ sessionId: 's1' }, { sessionId: 's2' }] });
    const rows = await WizardApi.listMySessions();
    expect(rows).toHaveLength(2);
    expect(rows[0].sessionId).toBe('s1');
  });

  it('getNextQuestion unwraps .value and parses JSON', async () => {
    fetchMock({ value: JSON.stringify({ id: 'laenge', answerType: 'Zahl', options: [], required: true }) });
    const q = await WizardApi.getNextQuestion('s1');
    expect(q?.id).toBe('laenge');
  });

  it('getNextQuestion returns null when value is "null"', async () => {
    fetchMock({ value: 'null' });
    expect(await WizardApi.getNextQuestion('s1')).toBeNull();
  });

  it('getTPPreview returns parsed TP array', async () => {
    fetchMock({ value: JSON.stringify([{ tpKey: 'TP1' }, { tpKey: 'TP2' }]) });
    const tps = await WizardApi.getTPPreview('s1');
    expect(tps).toHaveLength(2);
  });

  it('getOpenFields returns string array', async () => {
    fetchMock({ value: JSON.stringify(['laenge', 'gewicht']) });
    const fields = await WizardApi.getOpenFields('s1');
    expect(fields).toEqual(['laenge', 'gewicht']);
  });

  it('submitSession posts and returns sessionId', async () => {
    fetchMock({ sessionId: 'sess-99' });
    const result = await WizardApi.submitSession('sess-99');
    expect(result.sessionId).toBe('sess-99');
  });

  it('loadSessionAnswers returns SessionAnswer array from .value', async () => {
    fetchMock({ value: [{ questionId: 'q1', questionText: 'Q1', area: 'A', answer: 'Ja', source: 'human-confirmed', herkunft: 'Manuell', beleg: null, agentProposal: null }] });
    const ans = await WizardApi.loadSessionAnswers('s');
    expect(ans[0].questionId).toBe('q1');
  });

  it('loadDerivedTPs returns TP array from .value', async () => {
    fetchMock({ value: [{ tpKey: 'NI-----WE---2006ZUBA-', isAutomatic: true, level: 0 }] });
    const tps = await WizardApi.loadDerivedTPs('s');
    expect(tps[0].tpKey).toBe('NI-----WE---2006ZUBA-');
  });
});
