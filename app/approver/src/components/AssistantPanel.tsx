import { useEffect, useRef, useState } from 'react';
import { Avatar, Bar, Button, Input, Title } from '@ui5/webcomponents-react';
import BarDesign from '@ui5/webcomponents/dist/types/BarDesign.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import { t } from '@tpw/shared/src/i18n/index';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import { WizardApi } from '@tpw/shared/src/api/client';
import { ChatBubble } from '@tpw/shared/src/ui/ChatBubble';
import { rootKey } from '@tpw/shared/src/domain/tp';
import type { SessionRow, SessionAnswer, Vollstaendigkeit } from '@tpw/shared/src/api/types';
import type { Action, ChatMsg, ExplainPending } from '../state';
import '@ui5/webcomponents-icons/dist/ai.js';
import '@ui5/webcomponents-icons/dist/decline.js';
import '@ui5/webcomponents-icons/dist/paper-plane.js';

interface AssistantPanelProps {
  selected: SessionRow | null;
  sessionId: string;
  answers: SessionAnswer[];
  vollstaendigkeit: Vollstaendigkeit | null;
  assistantMessages: ChatMsg[];
  explainPending: ExplainPending | null;
  lastGreetedSessionId: string | null;
  dispatch: React.Dispatch<Action>;
  /** Forwarded from FlexibleColumnLayout slot prop */
  slot?: string;
}

const panelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  background: 'var(--sapBackgroundColor)',
  overflow: 'hidden',
};

const msgAreaStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  padding: '12px 12px 8px',
};

const sourceStyle: React.CSSProperties = {
  fontSize: '11px',
  color: 'var(--sapContent_LabelColor)',
  marginTop: '2px',
  paddingLeft: '4px',
};

const chipsStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  padding: '8px 12px',
  borderTop: '1px solid var(--sapList_BorderColor)',
};

const inputRowStyle: React.CSSProperties = {
  display: 'flex',
  gap: '8px',
  padding: '8px 12px 12px',
  alignItems: 'center',
};

function pushMsg(dispatch: React.Dispatch<Action>, msg: ChatMsg) {
  dispatch({ type: 'ADD_ASSISTANT_MSG', msg });
}

function buildGreeting(session: SessionRow, tpCount: number, v: Vollstaendigkeit | null, defaultsCount: number): string {
  const title = rootKey(session.ds100, session.switchNumber);
  const missing = v?.fehlendePflicht.length ?? 0;

  let text = missing === 0
    ? t('approver.greetingComplete', { title, count: tpCount })
    : t('approver.greetingIncomplete', { title, count: tpCount, missing });

  if (defaultsCount > 0) {
    text += t('approver.greetingDefaults', { count: defaultsCount });
  }

  return text;
}

export default function AssistantPanel({
  selected,
  sessionId,
  answers,
  vollstaendigkeit,
  assistantMessages,
  explainPending,
  lastGreetedSessionId,
  dispatch,
  slot,
}: AssistantPanelProps) {
  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);
  const msgEndRef = useRef<HTMLDivElement>(null);
  // Ref guard: prevents StrictMode double-invoke from sending the greeting twice
  // before MARK_SESSION_GREETED propagates through state.
  const greetingFiredRef = useRef<string | null>(null);

  // Greeting on session select — guard lives both in state (re-open safe) and
  // in a ref (StrictMode double-effect safe).
  useEffect(() => {
    if (!selected) return;
    if (lastGreetedSessionId === selected.sessionId) return;
    if (greetingFiredRef.current === selected.sessionId) return;
    greetingFiredRef.current = selected.sessionId;
    const tpCount = selected.derivedTPCount;
    const defaultsCount = answers.filter((a) => a.source === 'agent-default').length;
    const greeting = buildGreeting(selected, tpCount, vollstaendigkeit, defaultsCount);

    dispatch({ type: 'MARK_SESSION_GREETED', sessionId: selected.sessionId });
    pushMsg(dispatch, {
      kind: 'bot',
      text: greeting,
      source: `${t('approver.assistant')} · vollstaendigkeit() + ableitenTps()`,
    });
  }, [selected, answers, vollstaendigkeit, lastGreetedSessionId, dispatch]);

  // Handle EXPLAIN_TP via explainPending. Cleanup flag prevents stale dispatches
  // when a new explain request arrives before the previous fetch completes.
  useEffect(() => {
    if (!explainPending) return;

    let cancelled = false;
    const { tpKey, sessionId } = explainPending;

    WizardApi.erklaereTP(sessionId, tpKey)
      .then((result) => {
        if (cancelled) return;
        const suffix = tpKey.split('-').slice(-1)[0] ?? tpKey;
        const text = [
          `${suffix} · ${result.ergebnis}`,
          t('approver.explainRegel', { regel: result.regel, bedingungen: result.bedingungen }),
          t('approver.explainKlaerung', { klaerung: result.klaerung ?? 'keine' }),
        ].join('\n');

        pushMsg(dispatch, {
          kind: 'bot',
          text,
          source: `${t('approver.assistant')} · erklaere() aus Regeltabelle`,
        });
      })
      .catch(() => {
        if (cancelled) return;
        pushMsg(dispatch, {
          kind: 'bot',
          text: t('approver.explainError', { tpKey }),
          source: `${t('approver.assistant')} · erklaere()`,
        });
      })
      .finally(() => {
        if (!cancelled) dispatch({ type: 'EXPLAIN_DONE' });
      });

    return () => { cancelled = true; };
  }, [explainPending, dispatch]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [assistantMessages]);

  const handleChipMandatory = () => {
    if (!selected) return;
    pushMsg(dispatch, { kind: 'user', text: t('approver.chipMandatory') });

    ApproveApi.pruefeVollstaendigkeit(selected.sessionId)
      .then((v) => {
        const fehlende = v.fehlendePflicht;
        const text = fehlende.length === 0
          ? t('approver.chipMandatoryComplete')
          : t('approver.chipMandatoryIncomplete', {
              count: fehlende.length,
              list: fehlende.map((f) => f.frage).join(', '),
            });

        pushMsg(dispatch, {
          kind: 'bot',
          text,
          source: `${t('approver.assistant')} · pruefeVollstaendigkeit()`,
        });
      })
      .catch(() => {
        pushMsg(dispatch, {
          kind: 'bot',
          text: t('approver.vollstaendigkeitError'),
          source: `${t('approver.assistant')} · pruefeVollstaendigkeit()`,
        });
      });
  };

  const handleChipDefaults = () => {
    pushMsg(dispatch, { kind: 'user', text: t('approver.chipDefaults') });

    const defaults = answers.filter((a) => a.source === 'agent-default');
    if (defaults.length === 0) {
      pushMsg(dispatch, {
        kind: 'bot',
        text: t('approver.chipDefaultsNone'),
        source: 'SessionAnswer.source = agent-default',
      });
    } else {
      const list = defaults.map((a) => `• ${a.questionText}: ${a.answer}`).join('\n');
      pushMsg(dispatch, {
        kind: 'bot',
        text: t('approver.chipDefaultsList', { list }),
        source: 'SessionAnswer.source = agent-default',
      });
    }
  };

  const handleChipClarifications = () => {
    pushMsg(dispatch, { kind: 'user', text: t('approver.chipClarifications') });
    // Increment 1: no klaerung data stored — always empty
    pushMsg(dispatch, {
      kind: 'bot',
      text: t('approver.chipClarificationsNone'),
      source: 'Regelwerk/README §5',
    });
  };

  const handleSend = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || sending || !sessionId) return;
    setInputValue('');
    setSending(true);
    pushMsg(dispatch, { kind: 'user', text: trimmed });
    // Show thinking indicator
    const thinkingId = `thinking-${Date.now()}`;
    dispatch({ type: 'ADD_ASSISTANT_MSG', msg: { kind: 'bot', text: 'Ich denke nach …', source: '' } });
    try {
      const r = await ApproveApi.askAssistant(sessionId, trimmed);
      // Replace thinking bubble with real answer
      dispatch({ type: 'ADD_ASSISTANT_MSG', msg: { kind: 'bot', text: r.answer || '(keine Antwort erhalten)', source: r.source } });
    } catch (err) {
      dispatch({ type: 'ADD_ASSISTANT_MSG', msg: { kind: 'error', text: err instanceof Error ? err.message : String(err) } });
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={panelStyle} slot={slot}>
      <Bar
        design={BarDesign.Header}
        endContent={
          <Button
            icon="decline"
            design={ButtonDesign.Transparent}
            accessibleName={t('common.close')}
            tooltip={t('common.close')}
            onClick={() => dispatch({ type: 'TOGGLE_ASSISTANT' })}
          />
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Avatar size="XS" icon="ai" colorScheme="Accent10" />
          <Title level={TitleLevel.H5}>{t('approver.assistant')}</Title>
        </div>
      </Bar>

      <div style={msgAreaStyle}>
        {assistantMessages.map((msg, i) => (
          <div key={`${msg.kind}-${i}`}>
            <ChatBubble kind={msg.kind}>{msg.text}</ChatBubble>
            {msg.kind === 'bot' && msg.source && (
              <div style={sourceStyle}>{msg.source}</div>
            )}
          </div>
        ))}
        <div ref={msgEndRef} />
      </div>

      <div style={chipsStyle}>
        <Button design={ButtonDesign.Default} onClick={handleChipMandatory}>
          {t('approver.chipMandatory')}
        </Button>
        <Button design={ButtonDesign.Default} onClick={handleChipDefaults}>
          {t('approver.chipDefaults')}
        </Button>
        <Button design={ButtonDesign.Default} onClick={handleChipClarifications}>
          {t('approver.chipClarifications')}
        </Button>
      </div>

      <div style={inputRowStyle}>
        <Input
          style={{ flex: 1 }}
          placeholder={t('approver.askPlaceholder')}
          value={inputValue}
          disabled={sending}
          onInput={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if ((e as unknown as KeyboardEvent).key === 'Enter') void handleSend();
          }}
        />
        <Button
          icon="paper-plane"
          design={ButtonDesign.Emphasized}
          disabled={sending}
          accessibleName={t('common.send')}
          tooltip={t('common.send')}
          onClick={() => void handleSend()}
        />
      </div>
    </div>
  );
}
