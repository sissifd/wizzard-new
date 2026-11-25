import { Avatar } from '@ui5/webcomponents-react';
import { ChatBubble } from '@tpw/shared/src/ui/ChatBubble';
import { t } from '@tpw/shared/src/i18n/index';
import type { AppState, AppAction } from '../state';
import StartForm from './StartForm';
import QuestionCard from './QuestionCard';
import '@ui5/webcomponents-icons/dist/ai.js';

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
    gap: '16px',
    background: 'var(--sapGroup_ContentBackground)',
    border: '1px solid var(--sapGroup_TitleBorderColor)',
    borderRadius: '12px',
    padding: '16px',
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  } as React.CSSProperties,
  headerText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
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
  } as React.CSSProperties,
};

export default function ChatPanel({ state, dispatch }: ChatPanelProps) {
  const { phase, messages, question } = state;

  return (
    <section style={styles.panel}>
      <div style={styles.header}>
        <Avatar size="XS" icon="ai" colorScheme="Accent10" />
        <div style={styles.headerText}>
          <p style={styles.title}>{t('instandhalter.chatTitle')}</p>
          <p style={styles.subtitle}>{t('instandhalter.chatSubtitle')}</p>
        </div>
      </div>
      <div style={styles.messages}>
        <ChatBubble kind="bot">{t('instandhalter.greeting')}</ChatBubble>
        {messages.map((msg, i) => (
          <ChatBubble key={i} kind={msg.kind}>
            {msg.text}
          </ChatBubble>
        ))}
        {question !== null && <QuestionCard question={question} />}
      </div>
      {phase === 'new' && <StartForm dispatch={dispatch} />}
    </section>
  );
}
