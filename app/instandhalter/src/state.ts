import type { Phase, Question, SessionRow, TP } from '@tpw/shared/src/api/types';
import { phaseOf } from '@tpw/shared/src/domain/phase';

export interface ChatMsg {
  kind: 'bot' | 'user' | 'ack' | 'error' | 'done';
  text: string;
}

/** Format a Question as a readable chat bubble text with area, options and default hint. */
function questionBubble(q: Question, vorgabe?: string | null): string {
  let text = `📋 ${q.areaName}\n${q.text}`;
  if (q.answerType === 'Auswahl' && q.options.length > 0) {
    text += `\n\nAuswahl: ${q.options.join(' · ')}`;
  } else if (q.answerType === 'JaNein') {
    text += '\n\nJa oder Nein';
  } else if (q.answerType === 'Menge') {
    text += '\n\nAnzahl eingeben (0, 1, 2, …)';
  } else if (q.answerType === 'Einbauorte') {
    text += `\n\nEinbauorte wählen: ${q.options.slice(0, 6).join(', ')}${q.options.length > 6 ? ' …' : ''}`;
  }
  if (vorgabe) {
    text += `\n\n💡 Vorgabe: ${vorgabe}`;
  }
  if (q.erlaeuterung) {
    text += `\nℹ️ ${q.erlaeuterung}`;
  }
  return text;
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
        questionVorgabe?: string | null;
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
        questionVorgabe?: string | null;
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
      const { session, tps, question, openFields, createdMsg, questionVorgabe } = action.payload;
      const msgs: ChatMsg[] = [...state.messages, { kind: 'bot', text: createdMsg }];
      if (question) {
        msgs.push({ kind: 'bot', text: questionBubble(question, questionVorgabe) });
      }
      return {
        ...state,
        phase: question ? 'interview' : (tps.length > 0 ? 'ready' : 'interview'),
        session,
        tps,
        question,
        openFields,
        messages: msgs,
      };
    }
    case 'ANSWERED': {
      const { tps, question, openFields, userText, ackText, isDefault, questionVorgabe } = action.payload;
      const msgs: ChatMsg[] = [
        ...state.messages,
        { kind: 'user', text: userText },
        { kind: 'ack', text: ackText },
      ];
      if (question) {
        msgs.push({ kind: 'bot', text: questionBubble(question, questionVorgabe) });
      }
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
        messages: msgs,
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
