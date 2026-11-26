import { Toolbar, ToolbarButton } from '@ui5/webcomponents-react';
import ToolbarDesign from '@ui5/webcomponents/dist/types/ToolbarDesign.js';
import ToolbarItemOverflowBehavior from '@ui5/webcomponents/dist/types/ToolbarItemOverflowBehavior.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import '@ui5/webcomponents-icons/dist/sys-enter-2.js';
import '@ui5/webcomponents-icons/dist/add.js';
import '@ui5/webcomponents-icons/dist/ai.js';

type SessionStatus = string;

interface SubheaderActionsProps {
  status: SessionStatus;
  onApprove: () => void;
  onAddTp: () => void;
  onReject: () => void;
  onToggleAssistant: () => void;
}

export function isEditable(status: SessionStatus): boolean {
  return status === 'submitted' || status === 'editing';
}

export default function SubheaderActions({
  status,
  onApprove,
  onAddTp,
  onReject,
  onToggleAssistant,
}: SubheaderActionsProps) {
  return (
    <Toolbar design={ToolbarDesign.Transparent}>
      {isEditable(status) && (
        <ToolbarButton
          text={t('approver.approve')}
          design={ButtonDesign.Emphasized}
          icon="sys-enter-2"
          onClick={onApprove}
        />
      )}
      {isEditable(status) && (
        <ToolbarButton
          text={t('approver.addTp')}
          icon="add"
          onClick={onAddTp}
        />
      )}
      {isEditable(status) && (
        <ToolbarButton
          text={t('approver.reject')}
          design={ButtonDesign.Transparent}
          overflowPriority={ToolbarItemOverflowBehavior.AlwaysOverflow}
          onClick={onReject}
        />
      )}
      <ToolbarButton
        text={t('approver.assistant')}
        icon="ai"
        design={ButtonDesign.Transparent}
        overflowPriority={ToolbarItemOverflowBehavior.AlwaysOverflow}
        onClick={onToggleAssistant}
      />
    </Toolbar>
  );
}
