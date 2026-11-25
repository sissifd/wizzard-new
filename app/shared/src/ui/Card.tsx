import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

const styles = {
  card: {
    background: 'var(--sapGroup_ContentBackground)',
    border: '1px solid var(--sapGroup_TitleBorderColor)',
    borderRadius: '12px',
    overflow: 'hidden',
  } as React.CSSProperties,
  header: {
    padding: '10px 16px',
    borderBottom: '1px solid var(--sapList_BorderColor)',
  } as React.CSSProperties,
  title: {
    fontSize: '16px',
    fontFamily: 'var(--sapFontBoldFamily)',
    color: 'var(--sapTextColor)',
    margin: 0,
  } as React.CSSProperties,
  subtitle: {
    fontSize: '12px',
    color: 'var(--sapContent_LabelColor)',
    margin: 0,
    marginTop: '4px',
  } as React.CSSProperties,
  body: {
    padding: '14px 16px',
  } as React.CSSProperties,
} as const;

export function Card({ title, subtitle, children }: CardProps) {
  return (
    <div style={styles.card}>
      {(title ?? subtitle) && (
        <div style={styles.header}>
          {title && <p style={styles.title}>{title}</p>}
          {subtitle && <p style={styles.subtitle}>{subtitle}</p>}
        </div>
      )}
      <div style={styles.body}>{children}</div>
    </div>
  );
}
