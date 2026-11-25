import { Dialog, Bar, Button, MessageStrip, Text } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import type { SessionRow, TP } from '@tpw/shared/src/api/types';

interface SubmitDialogProps {
  open: boolean;
  session: SessionRow;
  tps: TP[];
  defaultsCount: number;
  submitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const styles = {
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '16px',
    width: '428px', // 460px dialog - 2×16px padding
  } as React.CSSProperties,
  note: {
    fontSize: '14px',
    color: 'var(--sapContent_LabelColor)',
  } as React.CSSProperties,
};

export function SubmitDialog({
  open,
  session,
  tps,
  defaultsCount,
  submitting,
  onConfirm,
  onCancel,
}: SubmitDialogProps) {
  const rootKey = session.ds100
    ? `${session.ds100}-----WE---${session.switchNumber}`
    : session.switchNumber;

  return (
    <Dialog
      open={open}
      headerText={t('instandhalter.submitDialogTitle')}
      style={{ width: '460px' }}
      footer={
        <Bar
          design="Footer"
          endContent={
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                design={ButtonDesign.Emphasized}
                disabled={submitting}
                onClick={onConfirm}
              >
                {t('instandhalter.submit')}
              </Button>
              <Button
                design={ButtonDesign.Transparent}
                disabled={submitting}
                onClick={onCancel}
              >
                {t('common.cancel')}
              </Button>
            </div>
          }
        />
      }
    >
      <div style={styles.body}>
        <Text>
          {t('instandhalter.submitDialogText', { rootKey, count: tps.length })}
        </Text>
        {defaultsCount > 0 && (
          <MessageStrip
            design={MessageStripDesign.Information}
            hideCloseButton
          >
            {t('instandhalter.submitDialogDefaults', { count: defaultsCount })}
          </MessageStrip>
        )}
        <Text style={styles.note}>{t('instandhalter.submitDialogNote')}</Text>
      </div>
    </Dialog>
  );
}
