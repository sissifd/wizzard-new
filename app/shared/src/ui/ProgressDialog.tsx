import { Dialog, Bar, Button, BusyIndicator, Icon } from '@ui5/webcomponents-react';
import '@ui5/webcomponents-icons/dist/sys-enter-2.js';
import '@ui5/webcomponents-icons/dist/pending.js';
import { t } from '@tpw/shared/src/i18n/index';

export type StepState = 'done' | 'running' | 'pending';

export interface ProgressStep {
  text: string;
  tech: string;
  state: StepState;
}

interface ProgressDialogProps {
  open: boolean;
  title: string;
  steps: ProgressStep[];
  onClose: () => void;
}

const allDone = (steps: ProgressStep[]) => steps.every((s) => s.state === 'done');

const styles = {
  list: {
    listStyle: 'none',
    margin: 0,
    padding: '8px 0',
  } as React.CSSProperties,
  item: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '8px 16px',
    minHeight: '28px',
  } as React.CSSProperties,
  iconDone: {
    color: 'var(--sapPositiveElementColor)',
    flexShrink: 0,
    marginTop: '2px',
  } as React.CSSProperties,
  iconPending: {
    color: 'var(--sapContent_NonInteractiveIconColor)',
    flexShrink: 0,
    marginTop: '2px',
  } as React.CSSProperties,
  textBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  } as React.CSSProperties,
  stepText: {
    fontSize: '14px',
    color: 'var(--sapTextColor)',
  } as React.CSSProperties,
  stepTech: {
    fontSize: '12px',
    color: 'var(--sapContent_LabelColor)',
  } as React.CSSProperties,
} as const;

export function ProgressDialog({ open, title, steps, onClose }: ProgressDialogProps) {
  const done = allDone(steps);

  return (
    <Dialog
      open={open}
      headerText={title}
      onClose={() => { if (done) onClose(); }}
      footer={
        <Bar
          design="Footer"
          endContent={
            <Button
              design="Emphasized"
              disabled={!done}
              onClick={onClose}
            >
              {t('common.close')}
            </Button>
          }
        />
      }
    >
      <ul style={styles.list}>
        {steps.map((step, i) => (
          <li key={i} style={styles.item}>
            {step.state === 'done' && (
              <Icon name="sys-enter-2" style={styles.iconDone} />
            )}
            {step.state === 'running' && (
              <BusyIndicator active size="S" delay={0} />
            )}
            {step.state === 'pending' && (
              <Icon name="pending" style={styles.iconPending} />
            )}
            <div style={styles.textBlock}>
              <span style={styles.stepText}>{step.text}</span>
              <span style={styles.stepTech}>{step.tech}</span>
            </div>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
