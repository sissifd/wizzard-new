import type { SessionRow, TP, Vollstaendigkeit, ApproveResult } from './types';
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

export const ApproveApi = {
  async listPendingSessions(): Promise<SessionRow[]> {
    const { value } = await get<{ value: string }>('/approve/listPendingSessions()');
    return JSON.parse(value) as SessionRow[];
  },

  async pruefeVollstaendigkeit(sessionId: string): Promise<Vollstaendigkeit> {
    const raw = await get<{ vollstaendig: boolean; fehlendePflicht: string }>(
      `/approve/pruefeVollstaendigkeit(sessionId='${sessionId}')`
    );
    return {
      vollstaendig: raw.vollstaendig,
      fehlendePflicht: JSON.parse(raw.fehlendePflicht) as { id: string; frage: string; bereich: string }[],
    };
  },

  async updateAnswer(
    sessionId: string,
    questionId: string,
    answer: string,
    source: string
  ): Promise<{ sessionId: string; questionId: string; tpPreview: TP[] }> {
    const raw = await post<{ sessionId: string; questionId: string; tpPreview: string }>(
      '/approve/updateAnswer',
      { sessionId, questionId, answer, source }
    );
    return {
      sessionId: raw.sessionId,
      questionId: raw.questionId,
      tpPreview: JSON.parse(raw.tpPreview) as TP[],
    };
  },

  async approve(sessionId: string): Promise<ApproveResult> {
    const raw = await post<{ sessionId: string; created: string; failed: string }>(
      '/approve/approve',
      { sessionId }
    );
    return {
      sessionId: raw.sessionId,
      created: JSON.parse(raw.created) as string[],
      failed: JSON.parse(raw.failed) as { tpKey: string; error: string }[],
    };
  },

  async reject(
    sessionId: string,
    reviewComment: string
  ): Promise<{ sessionId: string; status: string; reviewComment: string }> {
    return post('/approve/reject', { sessionId, reviewComment });
  },

  async askAssistant(sessionId: string, question: string): Promise<{ answer: string; source: string }> {
    return post('/approve/askAssistant', { sessionId, question }) as Promise<{ answer: string; source: string }>;
  },
};
