import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApproveApi } from './approve-client';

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

describe('ApproveApi', () => {
  it('listPendingSessions parses JSON-string array from .value', async () => {
    fetchMock({ value: JSON.stringify([{ sessionId: 's1', status: 'submitted', ds100: 'NI', switchNumber: '2006', basicForm: 'EWR', derivedTPCount: 25, createdAt: '2026-01-01', submittedAt: '2026-01-01', approvedAt: null, reviewComment: null, createdBy: 'instandhalter' }]) });
    const rows = await ApproveApi.listPendingSessions();
    expect(rows[0].sessionId).toBe('s1');
    expect(rows[0].status).toBe('submitted');
  });

  it('pruefeVollstaendigkeit parses fehlendePflicht JSON string', async () => {
    fetchMock({ vollstaendig: false, fehlendePflicht: JSON.stringify([{ id: 'zgv_ve', frage: 'Frage', bereich: 'Bereich' }]) });
    const v = await ApproveApi.pruefeVollstaendigkeit('s');
    expect(v.vollstaendig).toBe(false);
    expect(v.fehlendePflicht[0].id).toBe('zgv_ve');
  });

  it('updateAnswer parses tpPreview JSON string', async () => {
    fetchMock({ sessionId: 's', questionId: 'q', tpPreview: JSON.stringify([{ tpKey: 'x', isAutomatic: true }]) });
    const r = await ApproveApi.updateAnswer('s', 'q', 'Ja', 'thomas-edited');
    expect(r.tpPreview[0].tpKey).toBe('x');
  });

  it('approve parses created and failed JSON strings', async () => {
    fetchMock({ sessionId: 's', created: JSON.stringify(['k1', 'k2']), failed: JSON.stringify([]) });
    const r = await ApproveApi.approve('s');
    expect(r.created).toEqual(['k1', 'k2']);
    expect(r.failed).toHaveLength(0);
  });

  it('non-2xx throws BackendError with backend message and status', async () => {
    fetchMock({ error: { message: 'Validierungsfehler' } }, 400);
    await expect(ApproveApi.approve('s')).rejects.toMatchObject({ status: 400, message: 'Validierungsfehler' });
  });

  it('askAssistant returns {answer, source}', async () => {
    fetchMock({ answer: 'GPT-Antwort', source: 'GPT-5 · AI Core' });
    const r = await ApproveApi.askAssistant('s', 'Warum gibt es ZUBA-WA-02?');
    expect(r.answer).toBe('GPT-Antwort');
    expect(r.source).toMatch(/GPT-5/);
  });

  it('askAssistant 502 throws BackendError with status', async () => {
    fetchMock({ error: { message: 'AI-Anfrage fehlgeschlagen' } }, 502);
    await expect(ApproveApi.askAssistant('s', 'q')).rejects.toMatchObject({ status: 502 });
  });
});
