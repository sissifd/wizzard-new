import type { Phase, Question, SessionRow, TP } from '@tpw/shared/src/api/types';

export interface ChatMsg {
  kind: 'bot' | 'user' | 'ack' | 'error' | 'done';
  text: string;
}

export interface AppState {
  phase: Phase;
  session: SessionRow | null;
  question: Question | null;
  tps: TP[];
  openFields: string[];
  messages: ChatMsg[];
}

export type AppAction =
  | {
      type: 'START_SESSION';
      payload: { session: SessionRow; tps: TP[]; question: Question | null };
    }
  | {
      type: 'ANSWERED';
      payload: {
        tps: TP[];
        question: Question | null;
        openFields: string[];
        userText: string;
        ackText: string;
      };
    }
  | { type: 'SUBMITTED' };

export function initialState(): AppState {
  return {
    phase: 'new',
    session: null,
    question: null,
    tps: [],
    openFields: [],
    messages: [],
  };
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'START_SESSION': {
      const { session, tps, question } = action.payload;
      return {
        ...state,
        phase: question ? 'interview' : 'ready',
        session,
        tps,
        question,
        openFields: [],
      };
    }
    case 'ANSWERED': {
      const { tps, question, openFields, userText, ackText } = action.payload;
      return {
        ...state,
        phase: question || openFields.length > 0 ? 'interview' : 'ready',
        tps,
        question,
        openFields,
        messages: [
          ...state.messages,
          { kind: 'user', text: userText },
          { kind: 'ack', text: ackText },
        ],
      };
    }
    case 'SUBMITTED':
      return { ...state, phase: 'submitted' };
    default:
      return state;
  }
}
