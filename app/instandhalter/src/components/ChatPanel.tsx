import { Avatar } from '@ui5/webcomponents-react';
import { ChatBubble } from '@tpw/shared/src/ui/ChatBubble';
import { t } from '@tpw/shared/src/i18n/index';
import type { Phase } from '@tpw/shared/src/api/types';
import StartForm from './StartForm';
import '@ui5/webcomponents-icons/dist/ai.js';

interface ChatPanelProps {
  phase: Phase;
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

export default function ChatPanel({ phase }: ChatPanelProps) {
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
      </div>
      {phase === 'new' && <StartForm />}
    </section>
  );
}
