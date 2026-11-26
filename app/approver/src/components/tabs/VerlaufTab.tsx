import { Timeline, TimelineItem } from '@ui5/webcomponents-react';
import '@ui5/webcomponents-icons/dist/add.js';
import '@ui5/webcomponents-icons/dist/paper-plane.js';
import '@ui5/webcomponents-icons/dist/sys-enter-2.js';
import { t } from '@tpw/shared/src/i18n/index';
import type { SessionRow } from '@tpw/shared/src/api/types';
import { formatDate } from '../../state';

interface VerlaufTabProps {
  session: SessionRow;
}

const cardStyle: React.CSSProperties = {
  background: 'var(--sapGroup_ContentBackground)',
  border: '1px solid var(--sapGroup_TitleBorderColor)',
  borderRadius: '12px',
  overflow: 'hidden',
  marginTop: '12px',
  padding: '14px 16px',
};

export default function VerlaufTab({ session }: VerlaufTabProps) {
  return (
    <div style={cardStyle}>
      {/* Actor/username is not stored in SessionRow (Increment 1); subtitleText shows timestamp only. */}
      <Timeline>
        <TimelineItem
          icon="add"
          titleText={t('approver.verlaufAngelegt')}
          subtitleText={formatDate(session.createdAt)}
        />
        {session.submittedAt && (
          <TimelineItem
            icon="paper-plane"
            titleText={t('status.submitted')}
            subtitleText={formatDate(session.submittedAt)}
          />
        )}
        {session.approvedAt && (
          <TimelineItem
            icon="sys-enter-2"
            titleText={t('status.approved')}
            subtitleText={formatDate(session.approvedAt)}
          />
        )}
      </Timeline>
    </div>
  );
}
