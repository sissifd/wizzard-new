import type { SessionRow, TP, SessionAnswer, Vollstaendigkeit } from '@tpw/shared/src/api/types';

export interface ChatMsg {
  kind: 'bot' | 'user' | 'error';
  text: string;
  source?: string;
}

export interface ExplainPending {
  tpKey: string;
  sessionId: string;
}

export interface AppState {
  sessions: SessionRow[];
  selected: SessionRow | null;
  tps: TP[];
  prevTpKeys: Set<string>;
  answers: SessionAnswer[];
  vollstaendigkeit: Vollstaendigkeit | null;
  assistantOpen: boolean;
  assistantMessages: ChatMsg[];
  explainPending: ExplainPending | null;
  lastGreetedSessionId: string | null;
}

export type Action =
  | { type: 'SESSIONS_LOADED'; sessions: SessionRow[] }
  | { type: 'SELECT_SESSION'; session: SessionRow; tps: TP[]; answers: SessionAnswer[]; vollstaendigkeit: Vollstaendigkeit }
  | { type: 'TOGGLE_ASSISTANT' }
  | { type: 'ADD_ASSISTANT_MSG'; msg: ChatMsg }
  | { type: 'EXPLAIN_TP'; tpKey: string; sessionId: string }
  | { type: 'EXPLAIN_DONE' }
  | { type: 'MARK_SESSION_GREETED'; sessionId: string }
  | { type: 'TPS_UPDATED'; tps: TP[] }
  | { type: 'ANSWERS_UPDATED'; tps: TP[]; answers: SessionAnswer[] }
  | { type: 'SESSION_APPROVED'; sessionId: string }
  | { type: 'SESSION_REJECTED'; sessionId: string; reviewComment: string };

export function initialState(): AppState {
  return {
    sessions: [],
    selected: null,
    tps: [],
    prevTpKeys: new Set<string>(),
    answers: [],
    vollstaendigkeit: null,
    assistantOpen: false,
    assistantMessages: [],
    explainPending: null,
    lastGreetedSessionId: null,
  };
}

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SESSIONS_LOADED':
      return { ...state, sessions: action.sessions };

    case 'SELECT_SESSION':
      return {
        ...state,
        selected: action.session,
        tps: action.tps,
        prevTpKeys: new Set<string>(),
        answers: action.answers,
        vollstaendigkeit: action.vollstaendigkeit,
        // Reset chat and greeting guard so each session starts fresh
        assistantMessages: [],
        lastGreetedSessionId: null,
      };

    case 'TOGGLE_ASSISTANT':
      return { ...state, assistantOpen: !state.assistantOpen };

    case 'ADD_ASSISTANT_MSG':
      return {
        ...state,
        assistantMessages: [...state.assistantMessages, action.msg],
      };

    case 'EXPLAIN_TP':
      return {
        ...state,
        assistantOpen: true,
        explainPending: { tpKey: action.tpKey, sessionId: action.sessionId },
      };

    case 'EXPLAIN_DONE':
      return { ...state, explainPending: null };

    case 'MARK_SESSION_GREETED':
      return { ...state, lastGreetedSessionId: action.sessionId };

    case 'TPS_UPDATED':
      return { ...state, tps: action.tps };

    case 'ANSWERS_UPDATED':
      return {
        ...state,
        prevTpKeys: new Set(state.tps.map((tp) => tp.tpKey)),
        tps: action.tps,
        answers: action.answers,
      };

    case 'SESSION_APPROVED': {
      const updated = state.sessions.filter((s) => s.sessionId !== action.sessionId);
      const selected = state.selected?.sessionId === action.sessionId
        ? { ...state.selected, status: 'created' as const }
        : state.selected;
      return { ...state, sessions: updated, selected };
    }

    case 'SESSION_REJECTED': {
      const updated = state.sessions.map((s) =>
        s.sessionId === action.sessionId
          ? { ...s, status: 'editing' as const, reviewComment: action.reviewComment }
          : s
      );
      const selected = state.selected?.sessionId === action.sessionId
        ? { ...state.selected, status: 'editing' as const, reviewComment: action.reviewComment }
        : state.selected;
      return { ...state, sessions: updated, selected };
    }

    default:
      return state;
  }
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '–';
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr));
}
