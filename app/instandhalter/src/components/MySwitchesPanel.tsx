import { useEffect, useState } from 'react';
import { Bar, Button, Icon, List, ListItemGroup, ListItemStandard, MessageStrip, Title } from '@ui5/webcomponents-react';
import BarDesign from '@ui5/webcomponents/dist/types/BarDesign.js';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import ListItemType from '@ui5/webcomponents/dist/types/ListItemType.js';
import ValueState from '@ui5/webcomponents-base/dist/types/ValueState.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import { WizardApi } from '@tpw/shared/src/api/client';
import { rootKey } from '@tpw/shared/src/domain/tp';
import type { SessionRow } from '@tpw/shared/src/api/types';
import '@ui5/webcomponents-icons/dist/decline.js';
import '@ui5/webcomponents-icons/dist/feedback.js';
import '@ui5/webcomponents-icons/dist/pending.js';
import '@ui5/webcomponents-icons/dist/edit.js';
import '@ui5/webcomponents-icons/dist/employee.js';

interface MySwitchesPanelProps {
  onClose: () => void;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '';
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(dateStr));
}

const styles = {
  panel: {
    position: 'fixed',
    top: '44px',
    right: 0,
    bottom: 0,
    width: '520px',
    background: 'var(--sapGroup_ContentBackground)',
    boxShadow: 'var(--sapContent_Shadow3)',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 10,
    overflowY: 'auto',
  } as React.CSSProperties,
  detail: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '12px 16px',
    borderTop: '1px solid var(--sapList_BorderColor)',
  } as React.CSSProperties,
  detailHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  } as React.CSSProperties,
  detailTitle: {
    fontSize: '14px',
    fontFamily: 'var(--sapFontBoldFamily)',
    color: 'var(--sapTextColor)',
    margin: 0,
  } as React.CSSProperties,
  detailActions: {
    display: 'flex',
    gap: '8px',
  } as React.CSSProperties,
};

export default function MySwitchesPanel({ onClose }: MySwitchesPanelProps) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null);

  useEffect(() => {
    WizardApi.listMySessions()
      .then(setSessions)
      .catch(() => setSessions([]));
  }, []);

  const feedbackSessions = sessions.filter((s) => s.reviewComment !== null);
  const submittedSessions = sessions.filter(
    (s) => s.status === 'submitted' && s.reviewComment === null,
  );
  const totalCount = sessions.length;

  const selectedFeedback = feedbackSessions.find((s) => s.sessionId === selectedFeedbackId) ?? null;

  return (
    <div style={styles.panel}>
      <Bar
        design={BarDesign.Header}
        startContent={
          <Title level={TitleLevel.H4}>
            {t('instandhalter.mySwitchesCount', { count: totalCount })}
          </Title>
        }
        endContent={
          <Button
            design={ButtonDesign.Transparent}
            icon="decline"
            accessibleName={t('common.close')}
            tooltip={t('common.close')}
            onClick={onClose}
          />
        }
      />
      <List>
        <ListItemGroup headerText={t('instandhalter.groupFeedback')}>
          {feedbackSessions.map((s) => (
            <ListItemStandard
              key={s.sessionId}
              icon="feedback"
              type={ListItemType.Navigation}
              additionalText={t('status.needsFix')}
              additionalTextState={ValueState.Negative}
              description={t('instandhalter.feedbackDesc', {
                rootKey: rootKey(s.ds100, s.switchNumber),
                date: formatDate(s.submittedAt),
              })}
              onClick={() =>
                setSelectedFeedbackId((prev) => (prev === s.sessionId ? null : s.sessionId))
              }
            >
              {t('instandhalter.switchTitle', {
                switchNumber: s.switchNumber,
                ds100: s.ds100,
              })}
            </ListItemStandard>
          ))}
        </ListItemGroup>
        <ListItemGroup headerText={t('instandhalter.groupSubmitted')}>
          {submittedSessions.map((s) => (
            <ListItemStandard
              key={s.sessionId}
              icon="pending"
              additionalText={t('status.inReview')}
              additionalTextState={ValueState.Information}
              description={t('instandhalter.submittedDesc', {
                rootKey: rootKey(s.ds100, s.switchNumber),
                count: s.derivedTPCount,
                date: formatDate(s.submittedAt),
              })}
            >
              {t('instandhalter.switchTitle', {
                switchNumber: s.switchNumber,
                ds100: s.ds100,
              })}
            </ListItemStandard>
          ))}
        </ListItemGroup>
      </List>
      {selectedFeedback !== null && (
        <div style={styles.detail}>
          <div style={styles.detailHead}>
            <Icon name="employee" />
            <p style={styles.detailTitle}>{t('instandhalter.reviewCommentTitle')}</p>
          </div>
          <MessageStrip design={MessageStripDesign.Negative} hideCloseButton>
            {selectedFeedback.reviewComment}
          </MessageStrip>
          <div style={styles.detailActions}>
            <Button
              design={ButtonDesign.Transparent}
              onClick={() => setSelectedFeedbackId(null)}
            >
              {t('common.close')}
            </Button>
            <Button
              design={ButtonDesign.Emphasized}
              icon="edit"
              disabled
              tooltip={t('instandhalter.fixAnswerTooltip')}
              accessibleName={t('instandhalter.fixAnswer')}
            >
              {t('instandhalter.fixAnswer')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
