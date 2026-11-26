import { Tag } from '@ui5/webcomponents-react';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import type { TP } from '@tpw/shared/src/api/types';
import type { Action } from '../../state';
import TpTreeApprover from '../TpTreeApprover';

interface TpTabProps {
  tps: TP[];
  ds100: string;
  switchNumber: string;
  prevTpKeys: Set<string>;
  sessionId: string;
  dispatch: React.Dispatch<Action>;
}

const cardStyle: React.CSSProperties = {
  background: 'var(--sapGroup_ContentBackground)',
  border: '1px solid var(--sapGroup_TitleBorderColor)',
  borderRadius: '12px',
  overflow: 'hidden',
  marginTop: '12px',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 16px',
  borderBottom: '1px solid var(--sapList_BorderColor)',
};

const titleStyle: React.CSSProperties = {
  fontSize: '16px',
  fontFamily: 'var(--sapFontBoldFamily)',
  color: 'var(--sapTextColor)',
  margin: 0,
};

const legendStyle: React.CSSProperties = {
  display: 'flex',
  gap: '6px',
  alignItems: 'center',
  flexShrink: 0,
};

const bodyStyle: React.CSSProperties = {
  padding: '14px 16px',
};

export default function TpTab({ tps, ds100, switchNumber, prevTpKeys, sessionId, dispatch }: TpTabProps) {
  return (
    <div style={cardStyle}>
      <div style={headerStyle}>
        <p style={titleStyle}>{t('approver.tpsCardTitle')}</p>
        <div style={legendStyle}>
          <Tag design={TagDesign.Information} hideStateIcon>
            {t('common.legendA')}
          </Tag>
          <Tag design={TagDesign.Set2} colorScheme="6" hideStateIcon>
            {t('common.legendO')}
          </Tag>
        </div>
      </div>
      <div style={bodyStyle}>
        <TpTreeApprover
          tps={tps}
          ds100={ds100}
          switchNumber={switchNumber}
          prevTpKeys={prevTpKeys}
          sessionId={sessionId}
          dispatch={dispatch}
        />
      </div>
    </div>
  );
}
