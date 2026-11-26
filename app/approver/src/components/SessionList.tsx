import {
  Bar,
  Button,
  List,
  ListItemGroup,
  ListItemStandard,
  Title,
} from '@ui5/webcomponents-react';
import BarDesign from '@ui5/webcomponents/dist/types/BarDesign.js';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import ListSelectionMode from '@ui5/webcomponents/dist/types/ListSelectionMode.js';
import ValueState from '@ui5/webcomponents-base/dist/types/ValueState.js';
import { t } from '@tpw/shared/src/i18n/index';
import { rootKey } from '@tpw/shared/src/domain/tp';
import type { SessionRow } from '@tpw/shared/src/api/types';
import '@ui5/webcomponents-icons/dist/machine.js';
import '@ui5/webcomponents-icons/dist/upload.js';

interface SessionListProps {
  sessions: SessionRow[];
  selected: SessionRow | null;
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

export default function SessionList({ sessions, selected, onSelectSession, slot }: SessionListProps) {
  return (
    // slot must be forwarded so FlexibleColumnLayout can assign this element to the named column
    <div
      slot={slot}
      style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}
    >
      <Bar
        design={BarDesign.Header}
        endContent={
          <Button
            icon="upload"
            design={ButtonDesign.Transparent}
            tooltip={t('approver.fromDocumentTooltip')}
            disabled
          >
            {t('approver.fromDocument')}
          </Button>
        }
      >
        <Title level={TitleLevel.H5}>
          <span data-testid="session-list-title">
            {t('approver.listTitle', { count: sessions.length })}
          </span>
        </Title>
      </Bar>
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
