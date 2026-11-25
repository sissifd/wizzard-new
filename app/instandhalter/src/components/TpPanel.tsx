import { IllustratedMessage } from '@ui5/webcomponents-react';
import '@ui5/webcomponents-fiori/dist/illustrations/SimpleEmptyList.js';
import { Card } from '@tpw/shared/src/ui/Card';
import { KpiTile } from '@tpw/shared/src/ui/KpiTile';
import { t } from '@tpw/shared/src/i18n/index';
import type { TP } from '@tpw/shared/src/api/types';

interface TpPanelProps {
  tps: TP[];
}

const kpiGrid: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '8px',
  marginBottom: '16px',
};

const emptyText: React.CSSProperties = {
  textAlign: 'center',
  color: 'var(--sapTextColor)',
  margin: '8px 0',
  fontSize: '14px',
};

export default function TpPanel({ tps }: TpPanelProps) {
  const isEmpty = tps.length === 0;

  return (
    <section style={{ flex: 1, minWidth: 0 }}>
      <Card title={t('instandhalter.tpsTitle')}>
        <div style={kpiGrid}>
          <KpiTile
            label={t('instandhalter.kpiTotal')}
            value={isEmpty ? '–' : String(tps.length)}
            tone="neutral"
          />
          <KpiTile label={t('instandhalter.kpiA')} value="–" tone="neutral" />
          <KpiTile label={t('instandhalter.kpiO')} value="–" tone="neutral" />
          <KpiTile label={t('instandhalter.kpiOpen')} value="–" tone="neutral" />
        </div>
        {isEmpty && (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <p style={emptyText}>{t('instandhalter.emptyTitle')}</p>
            <IllustratedMessage
              name="SimpleEmptyList"
              subtitleText={t('instandhalter.emptySubtitle')}
            />
          </div>
        )}
      </Card>
    </section>
  );
}
