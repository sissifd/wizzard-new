import { useState } from 'react';
import {
  Button,
  Icon,
  List,
  ListItemCustom,
  ListItemGroup,
  MessageStrip,
  Toast,
} from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import { WizardApi } from '@tpw/shared/src/api/client';
import { t } from '@tpw/shared/src/i18n/index';
import type { SessionAnswer, TP } from '@tpw/shared/src/api/types';
import type { Action } from '../../state';
import EditAnswerDialog from '../EditAnswerDialog';
import '@ui5/webcomponents-icons/dist/message-information.js';
import '@ui5/webcomponents-icons/dist/message-warning.js';

interface HinweiseTabProps {
  answers: SessionAnswer[];
  sessionId: string;
  dispatch: React.Dispatch<Action>;
  /** Reserved for Increment 2 Klärungen — not used in Increment 1. */
  tps?: TP[];
}

const cardStyle: React.CSSProperties = {
  background: 'var(--sapGroup_ContentBackground)',
  border: '1px solid var(--sapGroup_TitleBorderColor)',
  borderRadius: '12px',
  overflow: 'hidden',
  marginTop: '12px',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '8px',
  padding: '4px 0',
  width: '100%',
};

const leftStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
};

const mainLineStyle: React.CSSProperties = {
  fontSize: '14px',
  color: 'var(--sapTextColor)',
  margin: 0,
};

const valueBoldStyle: React.CSSProperties = {
  fontFamily: 'var(--sapFontBoldFamily)',
};

const subLineStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--sapContent_LabelColor)',
  margin: '4px 0 0',
};

const buttonAreaStyle: React.CSSProperties = {
  display: 'flex',
  gap: '4px',
  flexShrink: 0,
  alignItems: 'center',
};

export default function HinweiseTab({ answers, sessionId, dispatch }: HinweiseTabProps) {
  const [editTarget, setEditTarget] = useState<SessionAnswer | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const defaults = answers.filter((a) => a.source === 'agent-default');

  const handleConfirm = async (answer: SessionAnswer) => {
    setConfirming(answer.questionId);
    setConfirmError(null);
    try {
      const result = await ApproveApi.updateAnswer(sessionId, answer.questionId, answer.answer, 'human-confirmed');
      const newAnswers = await WizardApi.loadSessionAnswers(sessionId);
      const newTps = result.tpPreview.length > 0 ? result.tpPreview : await WizardApi.loadDerivedTPs(sessionId);
      dispatch({ type: 'ANSWERS_UPDATED', tps: newTps, answers: newAnswers });
      setToastMessage(t('approver.confirmSuccess'));
      setToastOpen(true);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : String(err));
    } finally {
      setConfirming(null);
    }
  };

  return (
    <>
      {confirmError && (
        <MessageStrip
          design={MessageStripDesign.Negative}
          onClose={() => setConfirmError(null)}
          style={{ marginTop: '12px' }}
        >
          {confirmError}
        </MessageStrip>
      )}
      <div style={cardStyle}>
        <List separators="None">
          <ListItemGroup headerText={t('approver.groupDefaults', { count: defaults.length })}>
            {defaults.map((answer) => (
              <ListItemCustom key={answer.questionId}>
                <div style={rowStyle}>
                  <Icon name="message-information" style={{ flexShrink: 0, color: 'var(--sapContent_IconColor)', fontSize: '16px' }} />
                  <div style={leftStyle}>
                    <p style={mainLineStyle}>
                      {answer.questionText}:{' '}
                      <span style={valueBoldStyle}>{answer.answer || t('common.noneValue')}</span>
                    </p>
                    <p style={subLineStyle}>
                      {t('approver.defaultSource', { area: answer.area })}
                    </p>
                  </div>
                  <div style={buttonAreaStyle}>
                    <Button
                      design={ButtonDesign.Transparent}
                      accessibleName={t('approver.change')}
                      tooltip={t('approver.change')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditTarget(answer);
                      }}
                    >
                      {t('approver.change')}
                    </Button>
                    <Button
                      design={ButtonDesign.Default}
                      accessibleName={t('approver.confirm')}
                      tooltip={t('approver.confirm')}
                      disabled={confirming === answer.questionId}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleConfirm(answer);
                      }}
                    >
                      {t('approver.confirm')}
                    </Button>
                  </div>
                </div>
              </ListItemCustom>
            ))}
          </ListItemGroup>
          {/* Increment 1: klaerung is not yet part of DerivedTP → count always 0 */}
          <ListItemGroup headerText={t('approver.groupClarifications', { count: 0 })}>
            {/* no items in Increment 1 */}
          </ListItemGroup>
        </List>
      </div>

      {editTarget && (
        <EditAnswerDialog
          answer={editTarget}
          sessionId={sessionId}
          dispatch={dispatch}
          onClose={() => setEditTarget(null)}
          onSuccess={(msg) => {
            setEditTarget(null);
            setToastMessage(msg);
            setToastOpen(true);
          }}
        />
      )}
      <Toast open={toastOpen} onClose={() => setToastOpen(false)}>
        {toastMessage}
      </Toast>
    </>
  );
}
