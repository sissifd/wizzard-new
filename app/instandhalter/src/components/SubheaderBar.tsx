import { Bar, Button, Title } from '@ui5/webcomponents-react';
import BarDesign from '@ui5/webcomponents/dist/types/BarDesign.js';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { StatusTag } from '@tpw/shared/src/ui/StatusTag';
import type { UIStatus } from '@tpw/shared/src/ui/StatusTag';
import { t } from '@tpw/shared/src/i18n/index';
import type { Phase, SessionRow } from '@tpw/shared/src/api/types';
import '@ui5/webcomponents-icons/dist/inbox.js';
import '@ui5/webcomponents-icons/dist/paper-plane.js';

interface SubheaderBarProps {
  phase: Phase;
  session: SessionRow | null;
  submittable?: boolean;
  onSubmitClick?: () => void;
  onMySwitchesClick?: () => void;
}

function phaseToStatus(phase: Phase): UIStatus {
  switch (phase) {
    case 'new':
      return 'draft';
    case 'interview':
      return 'open';
    case 'ready':
      return 'ready';
    case 'submitted':
      return 'submitted';
  }
}

export default function SubheaderBar({
  phase,
  session,
  submittable = false,
  onSubmitClick,
  onMySwitchesClick,
}: SubheaderBarProps) {
  const title =
    session !== null
      ? t('instandhalter.switchTitle', {
          switchNumber: session.switchNumber,
          ds100: session.ds100,
        })
      : t('instandhalter.newSwitch');

  return (
    <Bar
      design={BarDesign.Subheader}
      startContent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Title level={TitleLevel.H4}>{title}</Title>
          <StatusTag status={phaseToStatus(phase)} data-testid="status-tag" />
        </div>
      }
      endContent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            icon="inbox"
            accessibleName={t('instandhalter.mySwitches')}
            tooltip={t('instandhalter.mySwitches')}
            onClick={onMySwitchesClick}
          >
            {t('instandhalter.mySwitches')}
          </Button>
          <Button
            design={ButtonDesign.Emphasized}
            icon="paper-plane"
            disabled={!submittable}
            accessibleName={t('instandhalter.submit')}
            tooltip={t('instandhalter.submit')}
            onClick={onSubmitClick}
          >
            {t('instandhalter.submit')}
          </Button>
        </div>
      }
    />
  );
}
