import type { ReactNode } from 'react';

export type ChatBubbleKind = 'bot' | 'user' | 'ack' | 'error' | 'done';

interface ChatBubbleProps {
  kind: ChatBubbleKind;
  children: ReactNode;
}

const bubbleStyle: Record<Exclude<ChatBubbleKind, 'ack'>, React.CSSProperties> = {
  bot: {
    background: 'var(--sapList_Background)',
    border: '1px solid var(--sapList_BorderColor)',
    borderRadius: '14px 14px 14px 4px',
    padding: '8px 14px',
    maxWidth: '90%',
    alignSelf: 'flex-start',
    whiteSpace: 'pre-line',
    lineHeight: 1.4,
    fontSize: '14px',
    color: 'var(--sapTextColor)',
  },
  user: {
    background: 'var(--sapButton_Emphasized_Background)',
    border: 'none',
    borderRadius: '14px 14px 4px 14px',
    padding: '8px 14px',
    maxWidth: '80%',
    alignSelf: 'flex-end',
    lineHeight: 1.4,
    fontSize: '14px',
    color: 'var(--sapButton_Emphasized_TextColor)',
  },
  error: {
    background: 'var(--sapErrorBackground)',
    border: '1px solid var(--sapErrorBorderColor)',
    borderRadius: '14px 14px 14px 4px',
    padding: '8px 14px',
    maxWidth: '90%',
    alignSelf: 'flex-start',
    whiteSpace: 'pre-line',
    lineHeight: 1.4,
    fontSize: '14px',
    color: 'var(--sapTextColor)',
  },
  done: {
    background: 'var(--sapSuccessBackground)',
    border: '1px solid var(--sapSuccessBorderColor)',
    borderRadius: '14px 14px 14px 4px',
    padding: '8px 14px',
    maxWidth: '90%',
    alignSelf: 'flex-start',
    whiteSpace: 'pre-line',
    lineHeight: 1.4,
    fontSize: '14px',
    color: 'var(--sapTextColor)',
  },
};

const ackStyle: React.CSSProperties = {
  fontSize: '13px',
  color: 'var(--sapContent_LabelColor)',
  alignSelf: 'flex-start',
};

export function ChatBubble({ kind, children }: ChatBubbleProps) {
  if (kind === 'ack') {
    return <span style={ackStyle}>{children}</span>;
  }
  return <div style={bubbleStyle[kind]}>{children}</div>;
}
