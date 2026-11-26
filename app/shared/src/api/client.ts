import type { Question, TP, SessionRow, SessionAnswer, ExplainResult } from './types';
import { BackendError } from './errors';

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const errBody = (await response.json()) as { error?: { message?: string } };
    throw new BackendError(response.status, errBody.error?.message ?? response.statusText);
  }
  return response.json() as Promise<T>;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return call<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function get<T>(path: string): Promise<T> {
  return call<T>(path);
}

function parseNullableQuestion(raw: string | null): Question | null {
  if (raw === null || raw === 'null') return null;
  return JSON.parse(raw) as Question;
}

let eingabenCache: Map<string, { vorgabe: string | null; werte: string | null; typ: string | null; frage: string | null }> | null = null;
let forlaCache: Map<string, string> | null = null;

export const WizardApi = {
  async createSession(
    ds100: string,
    switchNumber: string,
    basicForm: string
  ): Promise<{ sessionId: string }> {
    return post('/wizard/createSession', { ds100, switchNumber, basicForm });
  },

  async submitAnswer(
    sessionId: string,
    questionId: string,
    answer: string,
    source: string
  ): Promise<{ nextQuestion: Question | null; tpPreview: TP[] }> {
    const raw = await post<{ sessionId: string; nextQuestion: string | null; tpPreview: string }>(
      '/wizard/submitAnswer',
      { sessionId, questionId, answer, source }
    );
    return {
      nextQuestion: parseNullableQuestion(raw.nextQuestion),
      tpPreview: JSON.parse(raw.tpPreview) as TP[],
    };
  },

  async getNextQuestion(sessionId: string): Promise<Question | null> {
    const { value } = await get<{ value: string | null }>(
      `/wizard/getNextQuestion(sessionId='${sessionId}')`
    );
    return parseNullableQuestion(value);
  },

  async getTPPreview(sessionId: string): Promise<TP[]> {
    const { value } = await get<{ value: string }>(
      `/wizard/getTPPreview(sessionId='${sessionId}')`
    );
    return JSON.parse(value) as TP[];
  },

  async getOpenFields(sessionId: string): Promise<string[]> {
    const { value } = await get<{ value: string }>(
      `/wizard/getOpenFields(sessionId='${sessionId}')`
    );
    return JSON.parse(value) as string[];
  },

  async submitSession(sessionId: string): Promise<{ sessionId: string }> {
    return post('/wizard/submitSession', { sessionId });
  },

  async bulkSubmitWithDefaults(sessionId: string): Promise<{ sessionId: string; defaultedCount: number; status: string }> {
    return post('/wizard/bulkSubmitWithDefaults', { sessionId });
  },

  async getSession(sessionId: string): Promise<SessionRow> {
    return get<SessionRow>(`/wizard/Sessions('${sessionId}')`);
  },

  async listMySessions(): Promise<SessionRow[]> {
    const { value } = await get<{ value: SessionRow[] }>('/wizard/Sessions');
    return value;
  },

  async loadEingaben(): Promise<Map<string, { vorgabe: string | null; werte: string | null; typ: string | null; frage: string | null }>> {
    if (eingabenCache) return eingabenCache;
    const { value } = await get<{ value: Array<{ ID: string; vorgabe: string | null; werte: string | null; typ: string | null; frage: string | null }> }>(
      '/wizard/Eingaben?$select=ID,vorgabe,werte,typ,frage'
    );
    eingabenCache = new Map(value.map((row) => [row.ID, { vorgabe: row.vorgabe, werte: row.werte, typ: row.typ, frage: row.frage }]));
    return eingabenCache;
  },

  async loadForlaLabels(): Promise<Map<string, string>> {
    if (forlaCache) return forlaCache;
    const { value } = await get<{ value: Array<{ muster: string; bezeichnung: string }> }>(
      '/wizard/ForlaPlaetze?$select=muster,bezeichnung'
    );
    forlaCache = new Map(value.map((row) => [row.muster, row.bezeichnung]));
    return forlaCache;
  },

  async loadSessionAnswers(sessionId: string): Promise<SessionAnswer[]> {
    const { value } = await get<{ value: SessionAnswer[] }>(
      `/wizard/SessionAnswers?$filter=session_sessionId eq '${sessionId}'`
    );
    return value;
  },

  async loadDerivedTPs(sessionId: string): Promise<TP[]> {
    const { value } = await get<{ value: TP[] }>(
      `/wizard/DerivedTPs?$filter=session_sessionId eq '${sessionId}'`
    );
    return value;
  },

  async optionaleTPs(sessionId: string): Promise<TP[]> {
    const { value } = await get<{ value: string }>(
      `/wizard/optionaleTPs(sessionId='${sessionId}')`
    );
    return JSON.parse(value) as TP[];
  },

  async erklaereTP(sessionId: string, tpKey: string): Promise<ExplainResult> {
    return get<ExplainResult>(
      `/wizard/erklaereTP(sessionId='${sessionId}',tpKey='${tpKey}')`
    );
  },
};
