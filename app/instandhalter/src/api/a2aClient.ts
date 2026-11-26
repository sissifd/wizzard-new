// Module-level contextId keeps A2A session continuity across sends.
let _contextId: string | null = null;

interface A2aPart {
  text?: string;
}

interface A2aResult {
  answer: string;
  sessionId?: string;
  contextId: string;
}

export const A2aClient = {
  async sendMessage(text: string): Promise<A2aResult> {
    const messageId = crypto.randomUUID();
    const body = {
      jsonrpc: '2.0',
      id: 1,
      method: 'message/send',
      params: {
        message: { messageId, role: 'user', parts: [{ text }] },
        ...(_contextId ? { contextId: _contextId } : {}),
      },
    };
    const res = await fetch('/a2a/wizard-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`A2A HTTP ${res.status}`);
    const json = (await res.json()) as { result?: { contextId: string; status?: { message?: { parts?: A2aPart[] } } }; error?: { message?: string } };
    if (json.error) throw new Error(json.error.message ?? 'A2A error');
    const task = json.result!;
    _contextId = task.contextId;
    const parts: A2aPart[] = task.status?.message?.parts ?? [];
    const answer = parts.map((p) => p.text ?? '').join('');
    const sessionMatch = answer.match(
      /Session-ID:\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
    );
    return { answer, sessionId: sessionMatch?.[1], contextId: task.contextId };
  },

  reset() {
    _contextId = null;
  },
};
