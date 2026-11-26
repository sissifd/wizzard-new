import { useState, useCallback } from 'react';
import { Bar, Button, Dialog, MessageStrip, Text, Toast } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import { ProgressDialog } from '@tpw/shared/src/ui/ProgressDialog';
import type { ProgressStep } from '@tpw/shared/src/ui/ProgressDialog';
import type { Vollstaendigkeit } from '@tpw/shared/src/api/types';
import type { Action } from '../state';
import '@ui5/webcomponents-icons/dist/sys-enter-2.js';

function initialSteps(tpCount: number): ProgressStep[] {
  return [
    {
      text: t('approver.stepValidateTps'),
      tech: t('approver.stepValidateTpsTech'),
      state: 'pending',
    },
    {
      text: t('approver.stepCheckStatus'),
      tech: t('approver.stepCheckStatusTech'),
      state: 'pending',
    },
    {
      text: t('approver.stepBulkCreate', { count: tpCount }),
      tech: t('approver.stepBulkCreateTech'),
      state: 'pending',
    },
    {
      text: t('approver.stepSetStatus'),
      tech: t('approver.stepSetStatusTech'),
      state: 'pending',
    },
  ];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ApproveDialogProps {
  open: boolean;
  sessionId: string;
  rootKey: string;
  tpCount: number;
  vollstaendigkeit: Vollstaendigkeit | null;
  unbestaetigt: number;
  dispatch: React.Dispatch<Action>;
  onClose: () => void;
}

export default function ApproveDialog({
  open,
  sessionId,
  rootKey,
  tpCount,
  vollstaendigkeit,
  unbestaetigt,
  dispatch,
  onClose,
}: ApproveDialogProps) {
  const [progressOpen, setProgressOpen] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>(() => initialSteps(tpCount));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastText, setToastText] = useState('');

  const fehlende = vollstaendigkeit?.fehlendePflicht.length ?? 0;

  const warnParts: string[] = [];
  if (fehlende > 0) warnParts.push(t('approver.warnMandatory', { count: fehlende }));
  if (unbestaetigt > 0) warnParts.push(t('approver.warnDefaults', { count: unbestaetigt }));
  // Klärungen and Fertigmeldung: always show Fertigmeldung not checked in increment 1
  warnParts.push(t('approver.warnDocument'));

  const hasWarnings = warnParts.length > 0;

  const handleFreigeben = useCallback(async () => {
    setErrorMsg(null);
    const freshSteps = initialSteps(tpCount);
    setSteps(freshSteps);
    setProgressOpen(true);

    const updateStep = (index: number, state: ProgressStep['state']) => {
      setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, state } : s)));
    };

    try {
      // Start step 0
      updateStep(0, 'running');
      const result = await ApproveApi.approve(sessionId);
      await delay(300);
      updateStep(0, 'done');

      // Step 1
      updateStep(1, 'running');
      await delay(300);
      updateStep(1, 'done');

      // Step 2
      updateStep(2, 'running');
      await delay(300);
      updateStep(2, 'done');

      // Step 3
      updateStep(3, 'running');
      await delay(300);
      updateStep(3, 'done');

      dispatch({ type: 'SESSION_APPROVED', sessionId });
      setToastText(t('approver.toastApproved', { count: result.created.length }));
      setToastOpen(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      setProgressOpen(false); // close ProgressDialog so the error strip in ApproveDialog is visible
      setSteps((prev) =>
        prev.map((s) => (s.state === 'running' ? { ...s, state: 'pending' } : s))
      );
    }
  }, [sessionId, tpCount, dispatch]);

  const handleProgressClose = () => {
    setProgressOpen(false);
    onClose();
  };

  return (
    <>
      <Dialog
        open={open && !progressOpen}
        headerText={t('approver.approveDialogTitle')}
        style={{ width: '520px' }}
        onClose={onClose}
        footer={
          <Bar
            design="Footer"
            startContent={
              <Button
                design={ButtonDesign.Emphasized}
                icon="sys-enter-2"
                onClick={handleFreigeben}
              >
                {t('approver.approve')}
              </Button>
            }
            endContent={
              <Button design={ButtonDesign.Transparent} onClick={onClose}>
                {t('common.cancel')}
              </Button>
            }
          />
        }
      >
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Text>
            {t('approver.approveDialogText', { count: tpCount, rootKey })}
          </Text>
          {hasWarnings && (
            <MessageStrip
              design={MessageStripDesign.Critical}
              hideCloseButton
            >
              {t('approver.approveWarn', { points: warnParts.join(', ') })}
            </MessageStrip>
          )}
          {errorMsg && (
            <MessageStrip design={MessageStripDesign.Negative} hideCloseButton>
              {errorMsg}
            </MessageStrip>
          )}
        </div>
      </Dialog>

      <ProgressDialog
        open={progressOpen}
        title={t('approver.runApprove', { title: rootKey })}
        steps={steps}
        onClose={handleProgressClose}
      />

      <Toast open={toastOpen} onClose={() => setToastOpen(false)}>
        {toastText}
      </Toast>
    </>
  );
}
