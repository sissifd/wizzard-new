import { IllustratedMessage, MessageStrip } from '@ui5/webcomponents-react';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import '@ui5/webcomponents-fiori/dist/illustrations/SimpleEmptyList.js';
import { Card } from '@tpw/shared/src/ui/Card';
import { KpiTile } from '@tpw/shared/src/ui/KpiTile';
import { kpiCounts, rootKey } from '@tpw/shared/src/domain/tp';
import { t } from '@tpw/shared/src/i18n/index';
import type { SessionRow, TP } from '@tpw/shared/src/api/types';
import TpTree from './TpTree';

interface TpPanelProps {
  tps: TP[];
  session: SessionRow | null;
  openFields: string[];
  prevTpKeys?: Set<string>;
}

const kpiGrid: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '12px',
  marginBottom: '12px',
};

const keyLineStyle: React.CSSProperties = {
  fontSize: '13px',
  color: 'var(--sapContent_LabelColor)',
  margin: '0 0 4px',
};

export default function TpPanel({ tps, session, openFields, prevTpKeys }: TpPanelProps) {
  const hasSession = session !== null;
  const kpis = kpiCounts(tps, openFields.length);
  const rk = hasSession ? rootKey(session.ds100, session.switchNumber) : null;
  const keyLineText = hasSession && rk ? `${rk} · ${session.basicForm}` : t('instandhalter.noSwitchYet');
  const isEwl = hasSession && session.basicForm !== 'EWR' && tps.length === 0;
  const ewlHint = hasSession ? t('instandhalter.ewlHint', { basicForm: session.basicForm }) : '';

  return (
    <section style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <Card title={t('instandhalter.tpsTitle')}>
        {hasSession && <p style={keyLineStyle}>{keyLineText}</p>}
        <div style={kpiGrid}>
          <KpiTile
            label={t('instandhalter.kpiTotal')}
            value={hasSession ? String(kpis.total) : '–'}
            tone="neutral"
            testId="kpi-total"
          />
          <KpiTile
            label={t('instandhalter.kpiA')}
            value={hasSession ? String(kpis.a) : '–'}
            tone="neutral"
          />
          <KpiTile
            label={t('instandhalter.kpiO')}
            value={hasSession ? String(kpis.o) : '–'}
            tone="neutral"
          />
          <KpiTile
            label={t('instandhalter.kpiOpen')}
            value={hasSession ? String(kpis.open) : '–'}
            tone={hasSession ? (kpis.open > 0 ? 'critical' : 'positive') : 'neutral'}
            testId="kpi-open"
          />
        </div>
        {isEwl && (
          <MessageStrip design={MessageStripDesign.Critical} hideCloseButton>
            {ewlHint}
          </MessageStrip>
        )}
      </Card>
      <Card>
        {hasSession ? (
          <TpTree tps={tps} ds100={session.ds100} switchNumber={session.switchNumber} prevTpKeys={prevTpKeys} />
        ) : (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <IllustratedMessage
              name="SimpleEmptyList"
              titleText={t('instandhalter.emptyTitle')}
              subtitleText={t('instandhalter.emptySubtitle')}
            />
          </div>
        )}
      </Card>
    </section>
  );
}
