import {
  Button,
  List,
  ListItemGroup,
  ListItemStandard,
  Title,
} from '@ui5/webcomponents-react';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import ListSelectionMode from '@ui5/webcomponents/dist/types/ListSelectionMode.js';
import ValueState from '@ui5/webcomponents-base/dist/types/ValueState.js';
import { t } from '@tpw/shared/src/i18n/index';
import { rootKey } from '@tpw/shared/src/domain/tp';
import type { SessionRow } from '@tpw/shared/src/api/types';
import type { Action } from '../state';
import '@ui5/webcomponents-icons/dist/machine.js';
import '@ui5/webcomponents-icons/dist/upload.js';

interface SessionListProps {
  sessions: SessionRow[];
  selected: SessionRow | null;
  dispatch: React.Dispatch<Action>;
  onSelectSession: (session: SessionRow) => void;
  /** Forwarded from FlexibleColumnLayout slot prop */
  slot?: string;
}

const statusStateMap: Record<string, ValueState> = {
  submitted: ValueState.Information,
  editing: ValueState.Critical,
  created: ValueState.Positive,
  failed: ValueState.Negative,
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '8px 16px',
  background: 'var(--sapGroup_TitleBackground)',
  borderBottom: '1px solid var(--sapList_BorderColor)',
  flexShrink: 0,
};

export default function SessionList({ sessions, selected, onSelectSession, slot }: SessionListProps) {
  return (
    // slot must be forwarded so FlexibleColumnLayout can assign this element to the named column
    <div
      slot={slot}
      style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}
    >
      <div style={headerStyle}>
        <Title level={TitleLevel.H5}>
          <span data-testid="session-list-title">
            {t('approver.listTitle', { count: sessions.length })}
          </span>
        </Title>
        <Button
          design={ButtonDesign.Transparent}
          icon="upload"
          accessibleName={t('approver.fromDocument')}
          tooltip={t('approver.fromDocumentTooltip')}
          disabled
        >
          {t('approver.fromDocument')}
        </Button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        <List selectionMode={ListSelectionMode.Single}>
          <ListItemGroup headerText={t('approver.groupToReview')}>
            {sessions.map((session) => {
              const rk = rootKey(session.ds100, session.switchNumber);
              const isSelected = selected?.sessionId === session.sessionId;
              return (
                <ListItemStandard
                  key={session.sessionId}
                  icon="machine"
                  selected={isSelected}
                  description={t('approver.listDesc', {
                    rootKey: rk,
                    count: session.derivedTPCount,
                  })}
                  additionalText={t(`status.${session.status}`)}
                  additionalTextState={statusStateMap[session.status] ?? ValueState.None}
                  onClick={() => onSelectSession(session)}
                >
                  <span data-testid={`session-item-${session.switchNumber}-${session.ds100}`}>
                    {t('instandhalter.switchTitle', {
                      switchNumber: session.switchNumber,
                      ds100: session.ds100,
                    })}
                  </span>
                </ListItemStandard>
              );
            })}
          </ListItemGroup>
        </List>
      </div>
    </div>
  );
}
