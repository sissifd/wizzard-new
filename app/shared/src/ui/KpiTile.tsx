import { Label } from '@ui5/webcomponents-react';

type KpiTone = 'critical' | 'positive' | 'neutral';

interface KpiTileProps {
  label: string;
  value: string | number;
  tone?: KpiTone;
}

const toneColor: Record<KpiTone, string> = {
  critical: 'var(--sapCriticalTextColor)',
  positive: 'var(--sapPositiveTextColor)',
  neutral: 'var(--sapContent_LabelColor)',
};

const styles = {
  tile: {
    background: 'var(--sapList_Background)',
    border: '1px solid var(--sapList_BorderColor)',
    borderRadius: '8px',
    padding: '8px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  } as React.CSSProperties,
  value: {
    fontSize: '24px',
    fontFamily: 'var(--sapFontBoldFamily)',
    lineHeight: 1.2,
  } as React.CSSProperties,
} as const;

export function KpiTile({ label, value, tone = 'neutral' }: KpiTileProps) {
  return (
    <div style={styles.tile}>
      <Label style={{ fontSize: '12px', color: 'var(--sapContent_LabelColor)' }}>{label}</Label>
      <span style={{ ...styles.value, color: toneColor[tone] }}>{value}</span>
    </div>
  );
}
