import { useState, useRef, useCallback } from 'react';
import { Bar, Button, Dialog, Label, MessageStrip, Text, TextArea, Toast } from '@ui5/webcomponents-react';
import type { TextAreaDomRef } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import type { Vollstaendigkeit } from '@tpw/shared/src/api/types';
import type { Action } from '../state';

function buildPrefill(vollstaendigkeit: Vollstaendigkeit | null, unbestaetigt: number): string {
  const parts: string[] = [];
  for (const f of vollstaendigkeit?.fehlendePflicht ?? []) {
    parts.push(f.frage);
  }
  if (unbestaetigt > 0) {
    parts.push(t('approver.rejectDefaultsCount', { count: unbestaetigt }));
  }
  return parts.length > 0 ? parts.join(', ') : '';
}

interface RejectDialogProps {
  open: boolean;
  sessionId: string;
  vollstaendigkeit: Vollstaendigkeit | null;
  unbestaetigt: number;
  dispatch: React.Dispatch<Action>;
  onClose: () => void;
}

export default function RejectDialog({
  open,
  sessionId,
  vollstaendigkeit,
  unbestaetigt,
  dispatch,
  onClose,
}: RejectDialogProps) {
  const textAreaRef = useRef<TextAreaDomRef>(null);
  const [prefillValue, setPrefillValue] = useState(() =>
    t('approver.rejectPrefill', { points: buildPrefill(vollstaendigkeit, unbestaetigt) })
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastOpen, setToastOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleOpen = () => {
    const fresh = t('approver.rejectPrefill', {
      points: buildPrefill(vollstaendigkeit, unbestaetigt),
    });
    setPrefillValue(fresh);
    setErrorMsg(null);
  };

  const handleZurueckweisen = useCallback(async () => {
    const comment = textAreaRef.current?.value?.trim() ?? '';
    if (!comment) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await ApproveApi.reject(sessionId, comment);
      dispatch({ type: 'SESSION_REJECTED', sessionId, reviewComment: comment });
      setToastOpen(true);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [sessionId, dispatch, onClose]);

  return (
    <>
      <Dialog
        open={open}
        headerText={t('approver.rejectDialogTitle')}
        style={{ width: '520px' }}
        onOpen={handleOpen}
        onClose={onClose}
        footer={
          <Bar
            design="Footer"
            startContent={
              <Button
                design={ButtonDesign.Emphasized}
                onClick={handleZurueckweisen}
                disabled={loading}
              >
                {t('approver.reject')}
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
          <div>
            <Label required>{t('approver.rejectLabel')}</Label>
            <TextArea
              ref={textAreaRef}
              rows={4}
              style={{ width: '100%', marginTop: '4px' }}
              value={prefillValue}
            />
          </div>
          <Text>{t('approver.rejectNote')}</Text>
          {errorMsg && (
            <MessageStrip design={MessageStripDesign.Negative} hideCloseButton>
              {errorMsg}
            </MessageStrip>
          )}
        </div>
      </Dialog>

      <Toast open={toastOpen} onClose={() => setToastOpen(false)}>
        {t('approver.toastRejected')}
      </Toast>
    </>
  );
}
