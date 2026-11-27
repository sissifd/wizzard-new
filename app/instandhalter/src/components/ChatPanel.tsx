import { useState, useRef, useEffect } from 'react';
import { Avatar, Button } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { ChatBubble } from '@tpw/shared/src/ui/ChatBubble';
import { t } from '@tpw/shared/src/i18n/index';
import { WizardApi } from '@tpw/shared/src/api/client';
import { BackendError } from '@tpw/shared/src/api/errors';
import { newSuffixes } from '@tpw/shared/src/domain/tp';
import type { SessionRow } from '@tpw/shared/src/api/types';
import type { AppState, AppAction } from '../state';
import { A2aClient } from '../api/a2aClient';
import StartForm from './StartForm';
import QuestionCard from './QuestionCard';
import AnswerBar from './AnswerBar';
import ChatInput from './ChatInput';
import '@ui5/webcomponents-icons/dist/ai.js';
import '@ui5/webcomponents-icons/dist/lead.js';
import '@ui5/webcomponents-icons/dist/refresh.js';

const DemoPlayer =
  import.meta.env.VITE_FEATURE_DEMO_GOLDEN === '1'
    ? () => import('../dev/demo').then((m) => m.playGoldenDemo)
    : null;

interface ChatPanelProps {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

const styles = {
  panel: {
    width: '480px',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
    background: 'var(--sapGroup_ContentBackground)',
    border: '1px solid var(--sapGroup_TitleBorderColor)',
    borderRadius: '12px',
    overflow: 'hidden',
    height: '100%',
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '16px 16px 12px',
    flexShrink: 0,
  } as React.CSSProperties,
  headerText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    flex: 1,
  } as React.CSSProperties,
  title: {
    fontSize: '14px',
    fontFamily: 'var(--sapFontBoldFamily)',
    color: 'var(--sapTextColor)',
    margin: 0,
  } as React.CSSProperties,
  subtitle: {
    fontSize: '12px',
    color: 'var(--sapContent_LabelColor)',
    margin: 0,
  } as React.CSSProperties,
  messages: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    flex: 1,
    overflowY: 'auto',
    minHeight: 0,
    padding: '0 16px 8px',
  } as React.CSSProperties,
};

/** Load the Vorgabe (default value) for a question from the Eingaben catalogue. */
async function loadVorgabe(q: { id: string } | null): Promise<string | null> {
  if (!q) return null;
  try {
    const map = await WizardApi.loadEingaben();
    return map.get(q.id)?.vorgabe ?? null;
  } catch { return null; }
}

export default function ChatPanel({ state, dispatch }: ChatPanelProps) {
  const { phase, messages, question, session, tps } = state;
  const [a2aSending, setA2aSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (value: string, source: string = 'human-confirmed') => {
    if (!session || !question) return;

    const prevTps = tps;

    try {
      const { nextQuestion, tpPreview } = await WizardApi.submitAnswer(
        session.sessionId,
        question.id,
        value,
        source,
      );

      // getOpenFields is best-effort — if it fails, keep the previous count rather than blocking the whole flow
      let openFields: string[] = state.openFields;
      try {
        openFields = await WizardApi.getOpenFields(session.sessionId);
      } catch {
        // non-fatal: stale openFields count is acceptable, next answer will refresh it
      }

      const newSuffs = newSuffixes(prevTps, tpPreview);
      let ackText: string;
      if (newSuffs.length === 0) {
        ackText = t('instandhalter.ackNone');
      } else if (newSuffs.length === 1) {
        ackText = t('instandhalter.ackNewOne', { list: newSuffs[0] });
      } else {
        const displayList =
          newSuffs.slice(0, 4).join(', ') + (newSuffs.length > 4 ? '…' : '');
        ackText = t('instandhalter.ackNew', { count: newSuffs.length, list: displayList });
      }

      // Build display text for user bubble: Einbauorte uses ", " not ";" and "Keine" for empty
      const userText =
        question.answerType === 'Einbauorte'
          ? value === ''
            ? t('common.none')
            : value.split(';').join(', ')
          : value;

      // Load the Vorgabe for the next question so it appears in the chat bubble
      const questionVorgabe = await loadVorgabe(nextQuestion);

      dispatch({
        type: 'ANSWERED',
        payload: {
          tps: tpPreview,
          question: nextQuestion,
          openFields,
          userText,
          ackText,
          isDefault: source === 'agent-default',
          questionVorgabe,
        },
      });

      if (nextQuestion === null) {
        dispatch({
          type: 'ADD_MSG',
          payload: {
            kind: 'done',
            text: t('instandhalter.done', { count: tpPreview.length }),
          },
        });
      }
    } catch (err) {
      const message =
        err instanceof BackendError ? err.message : String(err);
      dispatch({ type: 'ADD_MSG', payload: { kind: 'error', text: message } });
    }
  };

  const handleA2aInput = async (text: string) => {
    dispatch({ type: 'ADD_MSG', payload: { kind: 'user', text } });
    setA2aSending(true);
    try {
      const result = await A2aClient.sendMessage(text);

      if (result.sessionId) {
        const [tpPreview, nextQuestion, openFields, sessionRow] = await Promise.all([
          WizardApi.getTPPreview(result.sessionId),
          WizardApi.getNextQuestion(result.sessionId),
          WizardApi.getOpenFields(result.sessionId),
          WizardApi.getSession(result.sessionId),
        ]);

        const session: SessionRow = {
          ...sessionRow,
          derivedTPCount: tpPreview.length,
        };

        const questionVorgabe = await loadVorgabe(nextQuestion);

        dispatch({
          type: 'START_SESSION',
          payload: { session, tps: tpPreview, question: nextQuestion, openFields, createdMsg: result.answer, questionVorgabe },
        });
      } else {
        dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: result.answer } });
      }
    } catch (err) {
      const message = err instanceof BackendError ? err.message : String(err);
      dispatch({ type: 'ADD_MSG', payload: { kind: 'error', text: message } });
    } finally {
      setA2aSending(false);
    }
  };

  const handleDemo = async () => {
    if (!session || !DemoPlayer) return;
    try {
      const play = await DemoPlayer();
      await play(session.sessionId, dispatch, state);
    } catch (err) {
      dispatch({
        type: 'ADD_MSG',
        payload: { kind: 'error', text: t('instandhalter.demoError', { message: String(err) }) },
      });
    }
  };

  const placeholder =
    phase === 'new'
      ? t('instandhalter.phStart')
      : phase === 'ready' || phase === 'submitted'
        ? t('instandhalter.phDone')
        : question?.answerType === 'Zahl' || question?.answerType === 'Text'
          ? t('instandhalter.phValue')
          : t('instandhalter.phAnswer');

  // phase 'new': enabled for A2A free-text input; disabled while A2A is in-flight.
  // phase 'interview' with question: enabled for structured answer input.
  // other phases: disabled.
  const inputDisabled =
    a2aSending || (phase !== 'new' && (phase !== 'interview' || question === null));

  const handleChatInput = (v: string) => {
    const trimmed = v.trim();
    if (phase === 'new') {
      void handleA2aInput(trimmed);
      return;
    }
    // Detect natural-language questions/commands → route to meta handler
    const looksLikeQuestion =
      trimmed.startsWith('?') ||
      trimmed.endsWith('?') ||
      /^(welche[nr]?|wie|was|warum|wann|wer|wo|stelle\s+mir|zeige?\s+mir|erkläre?|liste|nenn|hilf|kann\s+ich)\b/i.test(trimmed);

    // For Zahl/Menge fields: if the input is not numeric, treat as meta question
    const isNumericField = question?.answerType === 'Zahl' || question?.answerType === 'Menge';
    const isNumeric = /^\d+(\.\d+)?$/.test(trimmed);
    const forceMeta = isNumericField && !isNumeric && trimmed.length > 0;

    if (looksLikeQuestion || forceMeta) {
      void handleMetaQuestion(trimmed);
    } else {
      void handleSubmit(trimmed, 'human-confirmed');
    }
  };

  const handleMetaQuestion = async (text: string) => {
    if (!session) return;
    dispatch({ type: 'ADD_MSG', payload: { kind: 'user', text } });

    const lc = text.toLowerCase();

    // --- "Führe mich durch" / aktuelle Frage als Chat stellen ---
    // Trigger: any action/guidance intent that is NOT specifically about listing missing fields
    const isMissingFieldsQuery = /was fehlt|fehlend|noch.*offen|offen.*noch/i.test(lc);
    const isGuidanceIntent = !isMissingFieldsQuery && (
      /führ|durchführ|begleit|nächste.*frag|weiter|next|beginn|start/i.test(lc) ||
      /ich.*möcht|ich.*will|ich.*möchte/i.test(lc) ||
      /pflichtangaben.*beantwort|beantwort.*pflicht/i.test(lc) ||
      /wie.*kann.*du.*mir.*helf|was.*kannst.*du/i.test(lc) ||
      /hilf mir|begleite mich/i.test(lc)
    );

    if (isGuidanceIntent) {
      if (!question) {
        dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: 'Alle Pflichtangaben sind beantwortet! Du kannst jetzt einreichen.' } });
        return;
      }
      let prompt = `Gut, ich führe dich durch. Nächste Pflichtangabe:\n\n**${question.text}**`;
      if (question.answerType === 'Auswahl' && question.options.length > 0) {
        prompt += `\n\nErlaubte Werte:\n${question.options.map(o => `• ${o}`).join('\n')}`;
      } else if (question.answerType === 'JaNein') {
        prompt += '\n\nBitte mit Ja oder Nein antworten.';
      } else if (question.answerType === 'Menge') {
        prompt += '\n\nBitte eine ganze Zahl eingeben (0 oder größer).';
      } else if (question.answerType === 'Einbauorte') {
        prompt += `\n\nMehrfachauswahl — Optionen:\n${question.options.slice(0, 6).map(o => `• ${o}`).join('\n')}${question.options.length > 6 ? '\n• …' : ''}`;
      } else {
        prompt += '\n\nFreitext — tippe den Wert direkt ein.';
      }
      if (question.erlaeuterung) {
        prompt += `\n\n💡 ${question.erlaeuterung}`;
      }
      dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: prompt } });
      return;
    }

    // --- Frage über offene/fehlende Pflichtangaben ---
    if (/offen|fehlend|pflicht|was fehlt|noch.*frag/i.test(lc) || text.trim().startsWith('?')) {
      try {
        const [openFields, eingaben] = await Promise.all([
          WizardApi.getOpenFields(session.sessionId),
          WizardApi.loadEingaben(),
        ]);
        const labels = openFields.map((id) => eingaben.get(id)?.frage ?? id);
        const answer = openFields.length === 0
          ? 'Alle Pflichtangaben sind beantwortet. Du kannst jetzt einreichen.'
          : `Es fehlen noch ${openFields.length} Pflichtangaben:\n${labels.slice(0, 5).map(l => `• ${l}`).join('\n')}${openFields.length > 5 ? `\n• … und ${openFields.length - 5} weitere` : ''}`;
        dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: answer } });
      } catch {
        dispatch({ type: 'ADD_MSG', payload: { kind: 'error', text: 'Konnte offene Felder nicht laden.' } });
      }
      return;
    }

    // --- Frage über die aktuelle Frage / erlaubte Werte ---
    if (question && /wert|option|auswahl|bauform|möglichkeit|erlaubt|wie.*eingeben|wie.*antwort|was.*eingeben|format/i.test(lc)) {
      let answer = `Aktuelle Frage: "${question.text}"\n`;
      if (question.answerType === 'Auswahl' && question.options.length > 0) {
        answer += `Erlaubte Werte:\n${question.options.map(o => `• ${o}`).join('\n')}`;
      } else if (question.answerType === 'JaNein') {
        answer += 'Erlaubte Antworten: Ja oder Nein';
      } else if (question.answerType === 'Menge') {
        answer += 'Erwartet: eine ganze Zahl (0 oder größer)';
      } else if (question.answerType === 'Zahl') {
        answer += 'Erwartet: eine Dezimalzahl';
      } else if (question.answerType === 'Einbauorte') {
        answer += `Mehrfachauswahl aus: ${question.options.slice(0, 8).join(', ')}${question.options.length > 8 ? ' …' : ''}`;
      } else {
        answer += 'Erwartet: Freitext — tippe den Wert direkt ein';
      }
      dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: answer } });
      return;
    }

    // --- Allgemeine Hilfefrage ---
    const helpText = question
      ? `Ich begleite dich durch die Weichenerfassung.\n\nAktuelle Frage: "${question.text}"\n\nMöglichkeiten:\n• Frage direkt beantworten (Buttons oder Eingabefeld)\n• "? Offene Felder anzeigen" — zeigt was noch fehlt\n• "⚡ Alle Vorgaben übernehmen" — schließt mit Standardwerten ab\n• Fragen über erlaubte Werte: z.B. "welche Werte sind erlaubt?"`
      : 'Ich helfe dir beim Anlegen einer Weiche als TP-Struktur.\n\nNenne mir einfach: Betriebsstelle, Weichennummer und Grundbauform (z.B. "NI, Weiche 2006, EWR").';
    dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: helpText } });
  };

  const handleBulkDefaults = async () => {
    if (!session) return;
    dispatch({ type: 'ADD_MSG', payload: { kind: 'bot', text: 'Ich übernehme alle Standardwerte aus dem Regelwerk und reiche ein …' } });
    try {
      const result = await WizardApi.bulkSubmitWithDefaults(session.sessionId);
      dispatch({ type: 'SUBMITTED' });
      dispatch({ type: 'ADD_MSG', payload: { kind: 'done', text: `Einreichung abgeschlossen! ${result.defaultedCount} Standardwerte übernommen — ${tps.length} Technische Plätze werden nach Freigabe angelegt.` } });
    } catch (err) {
      dispatch({ type: 'ADD_MSG', payload: { kind: 'error', text: err instanceof Error ? err.message : 'Fehler beim Einreichen.' } });
    }
  };

  return (
    <section style={styles.panel}>
      <div style={styles.header}>
        <Avatar size="XS" icon="ai" colorScheme="Accent10" />
        <div style={styles.headerText}>
          <p style={styles.title}>{t('instandhalter.chatTitle')}</p>
          <p style={styles.subtitle}>{t('instandhalter.chatSubtitle')}</p>
        </div>
        {DemoPlayer !== null && session !== null && (
          <Button
            design={ButtonDesign.Transparent}
            icon="lead"
            accessibleName={t('instandhalter.demo')}
            tooltip={t('instandhalter.demoTooltip')}
            onClick={() => void handleDemo()}
          >
            {t('instandhalter.demo')}
          </Button>
        )}
      </div>
      <div style={styles.messages}>
        <ChatBubble kind="bot">{t('instandhalter.greeting')}</ChatBubble>
        {messages.map((msg, i) => {
          const testId =
            msg.kind === 'error'
              ? 'bubble-error'
              : msg.kind === 'ack'
                ? 'ack'
                : undefined;
          if (testId) {
            return (
              <span key={i} data-testid={testId}>
                <ChatBubble kind={msg.kind}>{msg.text}</ChatBubble>
              </span>
            );
          }
          return (
            <ChatBubble key={i} kind={msg.kind}>
              {msg.text}
            </ChatBubble>
          );
        })}
        {a2aSending && <ChatBubble kind="bot">{t('instandhalter.a2aThinking')}</ChatBubble>}
        <div ref={messagesEndRef} />
      </div>
      {phase === 'new' && <div style={{ padding: '0 16px 8px', flexShrink: 0 }}><StartForm dispatch={dispatch} /></div>}
      {phase === 'interview' && question !== null && (
        <div style={{ flexShrink: 0, borderTop: '1px solid var(--sapList_BorderColor)' }}>
          <QuestionCard question={question} />
          <div style={{ padding: '0 16px 12px' }}>
            <AnswerBar question={question} onSubmit={handleSubmit} />
          </div>
        </div>
      )}
      {phase === 'submitted' && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--sapList_BorderColor)' }}>
          <Button
            design={ButtonDesign.Emphasized}
            icon="refresh"
            accessibleName="Neue Weiche erfassen"
            tooltip="Neue Weiche erfassen"
            onClick={() => dispatch({ type: 'RESET' })}
            style={{ width: '100%' }}
          >
            Neue Weiche erfassen
          </Button>
        </div>
      )}
      {phase === 'interview' && (
        <div style={{ display: 'flex', gap: '8px', padding: '8px 16px 0', flexWrap: 'wrap' }}>
          <Button
            design={ButtonDesign.Transparent}
            onClick={() => void handleMetaQuestion('? Welche Pflichtangaben fehlen noch?')}
            style={{ fontSize: '12px' }}
          >
            ? Offene Felder anzeigen
          </Button>
          <Button
            design={ButtonDesign.Transparent}
            onClick={() => void handleBulkDefaults()}
            style={{ fontSize: '12px' }}
          >
            ⚡ Alle Vorgaben übernehmen &amp; einreichen
          </Button>
        </div>
      )}
      <div style={{ flexShrink: 0, padding: '0 16px 12px' }}>
        <ChatInput
          placeholder={placeholder}
          onSend={handleChatInput}
          disabled={inputDisabled}
        />
      </div>
    </section>
  );
}
