import type { Phase, Question, SessionRow, TP } from '@tpw/shared/src/api/types';
import { phaseOf } from '@tpw/shared/src/domain/phase';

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
  prevTpKeys: Set<string>;
  defaultsCount: number;
}

export type AppAction =
  | {
      type: 'START_SESSION';
      payload: {
        session: SessionRow;
        tps: TP[];
        question: Question | null;
        openFields: string[];
        createdMsg: string;
      };
    }
  | {
      type: 'ANSWERED';
      payload: {
        tps: TP[];
        question: Question | null;
        openFields: string[];
        userText: string;
        ackText: string;
        isDefault?: boolean;
      };
    }
  | { type: 'SUBMITTED' }
  | { type: 'RESET' }
  | { type: 'ADD_MSG'; payload: ChatMsg };

export function initialState(): AppState {
  return {
    phase: 'new',
    session: null,
    question: null,
    tps: [],
    openFields: [],
    messages: [],
    prevTpKeys: new Set(),
    defaultsCount: 0,
  };
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'START_SESSION': {
      const { session, tps, question, openFields, createdMsg } = action.payload;
      return {
        ...state,
        phase: question ? 'interview' : (tps.length > 0 ? 'ready' : 'interview'),
        session,
        tps,
        question,
        openFields,
        messages: [...state.messages, { kind: 'bot', text: createdMsg }],
      };
    }
    case 'ANSWERED': {
      const { tps, question, openFields, userText, ackText, isDefault } = action.payload;
      return {
        ...state,
        phase: phaseOf({
          hasSession: state.session !== null,
          nextQuestion: question,
          openCount: openFields.length,
          tpCount: tps.length,
          submitted: false,
        }),
        prevTpKeys: new Set(state.tps.map((tp) => tp.tpKey)),
        tps,
        question,
        openFields,
        defaultsCount: state.defaultsCount + (isDefault ? 1 : 0),
        messages: [
          ...state.messages,
          { kind: 'user', text: userText },
          { kind: 'ack', text: ackText },
        ],
      };
    }
    case 'SUBMITTED': {
      const session = state.session
        ? { ...state.session, status: 'submitted' }
        : state.session;
      // Clear question and openFields so QuestionCard and AnswerBar disappear
      return { ...state, phase: 'submitted', session, question: null, openFields: [], prevTpKeys: new Set() };
    }
    case 'RESET':
      // Full reset — back to new session state
      return initialState();
    case 'ADD_MSG':
      return { ...state, messages: [...state.messages, action.payload] };
    default:
      return state;
  }
}
