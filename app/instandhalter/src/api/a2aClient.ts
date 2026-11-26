// Module-level contextId keeps A2A session continuity across sends.
let _contextId: string | null = null;

const SESSION_UUID_RE = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

interface A2aPart {
  text?: string;
}

interface A2aHistoryMsg {
  parts?: A2aPart[];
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
    const json = (await res.json()) as {
      result?: { contextId: string; status?: { message?: { parts?: A2aPart[] } }; history?: A2aHistoryMsg[] };
      error?: { message?: string };
    };
    if (json.error) throw new Error(json.error.message ?? 'A2A error');
    const task = json.result!;
    _contextId = task.contextId;
    const parts: A2aPart[] = task.status?.message?.parts ?? [];
    const answer = parts.map((p) => p.text ?? '').join('');

    // Search the final answer AND all history entries for a UUID session ID
    // (GPT-5 reasoning may put the Session-ID in an intermediate message)
    const allTexts = [
      answer,
      ...(task.history ?? []).flatMap((m) => (m.parts ?? []).map((p) => p.text ?? '')),
    ];
    let sessionId: string | undefined;
    for (const t of allTexts) {
      const m = t.match(/Session-ID:\s*([0-9a-f-]{36})/i) ?? t.match(/sessionId[:\s"]+([0-9a-f-]{36})/i);
      if (m) { sessionId = m[1]; break; }
      // Also look for bare UUIDs that look like CAP session IDs after "angelegt"
      if (/angelegt/i.test(t)) {
        const bare = t.match(SESSION_UUID_RE);
        if (bare) { sessionId = bare[1]; break; }
      }
    }

    return { answer, sessionId, contextId: task.contextId };
  },

  reset() {
    _contextId = null;
  },
};
