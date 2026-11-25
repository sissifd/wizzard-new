import { Bar, Button, Title } from '@ui5/webcomponents-react';
import BarDesign from '@ui5/webcomponents/dist/types/BarDesign.js';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { StatusTag } from '@tpw/shared/src/ui/StatusTag';
import { t } from '@tpw/shared/src/i18n/index';
import '@ui5/webcomponents-icons/dist/inbox.js';
import '@ui5/webcomponents-icons/dist/paper-plane.js';

interface SubheaderBarProps {
  submittable?: boolean;
}

export default function SubheaderBar({ submittable = false }: SubheaderBarProps) {
  return (
    <Bar
      design={BarDesign.Subheader}
      startContent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Title level={TitleLevel.H4}>{t('instandhalter.newSwitch')}</Title>
          <StatusTag status="draft" data-testid="status-tag" />
        </div>
      }
      endContent={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            icon="inbox"
            accessibleName={t('instandhalter.mySwitches')}
            tooltip={t('instandhalter.mySwitches')}
          >
            {t('instandhalter.mySwitches')}
          </Button>
          <Button
            design={ButtonDesign.Emphasized}
            icon="paper-plane"
            disabled={!submittable}
            accessibleName={t('instandhalter.submit')}
            tooltip={t('instandhalter.submit')}
          >
            {t('instandhalter.submit')}
          </Button>
        </div>
      }
    />
  );
}
