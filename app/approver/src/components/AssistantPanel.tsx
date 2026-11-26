import { Avatar, Bar, Button, Title } from '@ui5/webcomponents-react';
import BarDesign from '@ui5/webcomponents/dist/types/BarDesign.js';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import { t } from '@tpw/shared/src/i18n/index';
import '@ui5/webcomponents-icons/dist/ai.js';
import '@ui5/webcomponents-icons/dist/decline.js';
import type { Action } from '../state';

interface AssistantPanelProps {
  dispatch: React.Dispatch<Action>;
  /** Forwarded from FlexibleColumnLayout slot prop */
  slot?: string;
}

const panelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  background: 'var(--sapBackgroundColor)',
};

export default function AssistantPanel({ dispatch, slot }: AssistantPanelProps) {
  return (
    <div style={panelStyle} slot={slot}>
      <Bar
        design={BarDesign.Header}
        endContent={
          <Button
            icon="decline"
            design="Transparent"
            tooltip={t('common.close')}
            onClick={() => dispatch({ type: 'TOGGLE_ASSISTANT' })}
          />
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Avatar size="XS" icon="ai" colorScheme="Accent10" />
          <Title level={TitleLevel.H5}>{t('approver.assistant')}</Title>
        </div>
      </Bar>
      {/* Task 8: full assistant chat panel */}
    </div>
  );
}
